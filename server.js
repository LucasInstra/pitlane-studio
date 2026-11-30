import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { categories, MAX_PHOTO_BYTES, PHOTO_TYPES } from './public/catalog.js';

const port = Number(process.env.PORT || 3000);
const apiKey = process.env.OPENAI_API_KEY?.trim();
const model = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1.5';
const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/catalog.js', ['catalog.js', 'text/javascript; charset=utf-8']],
  ['/studio.css', ['studio.css', 'text/css; charset=utf-8']],
  ['/coupe.svg', ['coupe.svg', 'image/svg+xml']]
]);

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

async function readForm(req) {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.startsWith('multipart/form-data;')) {
    throw new RequestError(415, 'Send a car photo with the build sheet.');
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_PHOTO_BYTES + 16 * 1024) {
      throw new RequestError(413, 'Choose a photo no larger than 8 MB.');
    }
    chunks.push(chunk);
  }
  try {
    return await new Response(Buffer.concat(chunks), { headers: { 'Content-Type': contentType } }).formData();
  } catch {
    throw new RequestError(400, 'Could not read the upload. Choose the photo again.');
  }
}

function buildPrompt(form) {
  const edits = [];
  for (const category of categories) {
    const option = category.options.find(({ id }) => id === form.get(category.id));
    if (!option) throw new RequestError(400, `Choose a valid ${category.label.toLowerCase()}.`);
    if (option.edit) edits.push(option.edit);
  }
  if (!edits.length) throw new RequestError(400, 'Choose at least one change to render.');
  return [
    'Edit this client car photo into a photorealistic customization proposal.',
    'Keep the same car, body shape, camera position, framing, lighting and surroundings.',
    'Apply only the changes listed below. Keep all other details as photographed.',
    ...edits
  ].join('\n');
}

async function renderCar(req, res) {
  if (!apiKey) throw new RequestError(503, 'Set OPENAI_API_KEY in .env and restart the studio to enable rendering.');
  const form = await readForm(req);
  const photo = form.get('photo');
  if (!(photo instanceof File) || !PHOTO_TYPES.includes(photo.type) || !photo.size) {
    throw new RequestError(400, 'Choose a JPEG, PNG or WebP car photo.');
  }
  if (photo.size > MAX_PHOTO_BYTES) throw new RequestError(413, 'Choose a photo no larger than 8 MB.');

  const edit = new FormData();
  edit.set('prompt', buildPrompt(form));
  edit.set('image', photo, `car.${photo.type.split('/')[1]}`);
  edit.set('model', model);
  edit.set('quality', 'medium');
  edit.set('output_format', 'png');

  let result;
  try {
    const response = await fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST', headers: { Authorization: `Bearer ${apiKey}` }, body: edit,
      signal: AbortSignal.timeout(240_000)
    });
    if (!response.ok) {
      if ([401, 403].includes(response.status)) throw new RequestError(502, 'Check the studio API key and its image model access.');
      if (response.status === 429) throw new RequestError(429, 'The render limit was reached. Check the API quota or try later.');
      if (response.status === 400) throw new RequestError(422, 'The image service declined the edit. Check the photo and configured model.');
      throw new RequestError(502, 'The image service is unavailable. Try again later.');
    }
    result = await response.json();
  } catch (error) {
    if (error instanceof RequestError) throw error;
    if (error.name === 'TimeoutError') throw new RequestError(504, 'The render timed out. Try again later.');
    throw new RequestError(502, 'Could not reach the image service. Check the connection and try again.');
  }
  const image = result?.data?.[0]?.b64_json;
  if (!image) throw new RequestError(502, 'The image service returned no concept. Try again.');
  res.writeHead(200, { 'Content-Type': 'image/png' });
  res.end(Buffer.from(image, 'base64'));
}

const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    const portSuffix = server.address().port === 80 ? '' : `:${server.address().port}`;
    const allowedHosts = [`127.0.0.1${portSuffix}`, `localhost${portSuffix}`];
    if (!allowedHosts.includes(req.headers.host)) throw new RequestError(403, 'Use the local studio address.');
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (req.method === 'POST' && pathname === '/api/render') {
      if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}`) {
        throw new RequestError(403, 'Request must come from this studio.');
      }
      await renderCar(req, res);
      return;
    }
    if (req.method === 'GET' && pathname === '/api/status') {
      sendJson(res, 200, { renderingEnabled: Boolean(apiKey) });
      return;
    }
    const asset = assets.get(pathname);
    if (req.method !== 'GET' || !asset) throw new RequestError(404, 'Not found.');
    const [file, type] = asset;
    const body = await readFile(new URL(`./public/${file}`, import.meta.url));
    res.writeHead(200, { 'Content-Type': type });
    res.end(body);
  } catch (error) {
    sendJson(res, error.status || 500, { error: error instanceof RequestError ? error.message : 'Unexpected studio error.' });
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Pitlane Studio: http://127.0.0.1:${server.address().port}`);
});
