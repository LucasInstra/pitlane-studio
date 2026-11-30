import { exec } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { categories, MAX_PHOTO_BYTES, MAX_REFERENCE_PHOTOS, PHOTO_TYPES } from './public/catalog.js';

const port = Number(process.env.PORT || 3000);
const apiKey = process.env.OPENAI_API_KEY?.trim();
const azureApiKey = process.env.AZURE_OPENAI_API_KEY?.trim();
const azureResource = process.env.AZURE_OPENAI_RESOURCE?.trim() || '';
const azureDeployment = process.env.AZURE_OPENAI_DEPLOYMENT?.trim() || '';
const useAzure = Boolean(azureResource || azureDeployment || azureApiKey);
const provider = useAzure ? 'Azure AI Foundry' : 'OpenAI';
const model = useAzure ? azureDeployment : process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2';
const imageQuality = process.env.IMAGE_QUALITY?.trim() || 'low';
const editsUrl = useAzure
  ? `https://${azureResource}.openai.azure.com/openai/v1/images/edits`
  : 'https://api.openai.com/v1/images/edits';
const runCommand = promisify(exec);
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

function configurationIssue() {
  if (!['low', 'medium', 'high'].includes(imageQuality)) {
    return 'Set IMAGE_QUALITY to low, medium or high in .env, then restart.';
  }
  if (useAzure) {
    if (!/^[a-z0-9-]+$/i.test(azureResource) || !azureDeployment) {
      return 'Set AZURE_OPENAI_RESOURCE to the resource subdomain and AZURE_OPENAI_DEPLOYMENT to the deployment name in .env, then restart.';
    }
  } else if (!apiKey) {
    return 'Preview mode. Configure Azure AI Foundry or an OpenAI API key in .env and restart to enable rendering.';
  }
  return null;
}

async function imageServiceHeaders() {
  if (!useAzure) return { Authorization: `Bearer ${apiKey}` };
  if (azureApiKey) return { 'api-key': azureApiKey };
  // The command is fixed. The CLI handles sign-in and token renewal on the workstation.
  try {
    const { stdout } = await runCommand(
      'az account get-access-token --resource https://cognitiveservices.azure.com/ --query accessToken -o tsv --only-show-errors',
      { timeout: 30_000, windowsHide: true }
    );
    const token = stdout.trim();
    if (token) return { Authorization: `Bearer ${token}` };
  } catch {
    // CLI diagnostics can contain account details; return an actionable message instead.
  }
  throw new RequestError(503, 'Azure CLI could not provide a token. Check that az is installed and run az login on the studio workstation.');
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
    if (total > (1 + MAX_REFERENCE_PHOTOS) * MAX_PHOTO_BYTES + 16 * 1024) {
      throw new RequestError(413, 'Use one main photo and up to two references, no larger than 8 MB each.');
    }
    chunks.push(chunk);
  }
  try {
    return await new Response(Buffer.concat(chunks), { headers: { 'Content-Type': contentType } }).formData();
  } catch {
    throw new RequestError(400, 'Could not read the upload. Choose the photo again.');
  }
}

function buildPrompt(form, output) {
  const edits = [];
  for (const category of categories) {
    const option = category.options.find(({ id }) => id === form.get(category.id));
    if (!option) throw new RequestError(400, `Choose a valid ${category.label.toLowerCase()}.`);
    if (option.edit) edits.push(option.edit);
  }
  if (!edits.length) throw new RequestError(400, 'Choose at least one change to render.');
  return [
    'Photograph the exact vehicle in the first image as a finished customization proposal. Additional input images are alternate views of that same car, for details hidden in the first view.',
    'Lock the identity of this individual vehicle: generation, trim, silhouette, doors, body panels, lamps, grille, bumpers, glass, badging, decals, accessories and distinguishing marks. Preserve the photographed paint, wheels, tires and ride height except where explicitly changed below. Do not substitute a similar car, add styling upgrades, or mirror asymmetric details.',
    'Replace the source surroundings with the Pitlane photo studio: seamless neutral light-gray cyclorama, matte gray floor, broad overhead strip softbox and a soft camera-left fill, daylight white balance, natural contact shadows. Use clean automotive catalog photography, a level 70 mm-equivalent lens and realistic reflections. Keep the whole car and both bumpers inside frame.',
    output === 'sheet'
      ? 'Deliver one landscape 2-by-2 contact sheet of this ONE finished car. Four equal panels, one complete car per panel: upper left front three-quarter, upper right full side profile, lower left rear three-quarter, lower right straight-on front. Show four genuinely different camera positions, never flip or repeat a view. Keep the same build, studio, lighting, exposure, camera height and relative vehicle scale throughout. No captions, graphics, or text overlays.'
      : 'Deliver one landscape studio photograph from the viewing angle nearest the first photo; keep the car large in frame. No captions, graphics, or text overlays.',
    'Apply precisely these changes to the vehicle in every view:',
    ...edits
  ].join('\n');
}

async function renderCar(req, res) {
  const issue = configurationIssue();
  if (issue) throw new RequestError(503, issue);
  const form = await readForm(req);
  const output = form.get('output') ?? 'preview';
  if (!['preview', 'sheet'].includes(output)) throw new RequestError(400, 'Choose a preview or a studio sheet.');
  const references = form.getAll('reference');
  if (references.length > MAX_REFERENCE_PHOTOS) throw new RequestError(400, 'Choose at most two reference photos.');
  const photos = [form.get('photo'), ...references];
  for (const photo of photos) {
    if (!(photo instanceof File) || !PHOTO_TYPES.includes(photo.type) || !photo.size) {
      throw new RequestError(400, 'Choose JPEG, PNG or WebP car photos.');
    }
    if (photo.size > MAX_PHOTO_BYTES) throw new RequestError(413, 'Each photo must be no larger than 8 MB.');
  }

  const edit = new FormData();
  edit.set('prompt', buildPrompt(form, output));
  photos.forEach((photo, index) => {
    const name = index === 0 ? 'car' : `reference-${index}`;
    edit.append(photos.length === 1 ? 'image' : 'image[]', photo, `${name}.${photo.type.split('/')[1]}`);
  });
  edit.set('model', model);
  edit.set('size', '1536x1024');
  edit.set('quality', imageQuality);
  edit.set('output_format', 'png');

  let result;
  try {
    const headers = await imageServiceHeaders();
    const response = await fetch(editsUrl, {
      method: 'POST', headers, body: edit, redirect: 'error',
      signal: AbortSignal.timeout(240_000)
    });
    if (!response.ok) {
      if (useAzure && [401, 403].includes(response.status)) {
        if (azureApiKey) throw new RequestError(502, 'Azure denied the edit. Check that AZURE_OPENAI_API_KEY belongs to the configured resource and key access is enabled.');
        throw new RequestError(502, 'Azure denied the edit. Check the az login account and its inference access to this Foundry resource.');
      }
      if (useAzure && response.status === 404) throw new RequestError(502, 'Azure could not find this image deployment. Check the resource and deployment names in .env.');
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
      const setupMessage = configurationIssue();
      sendJson(res, 200, { renderingEnabled: !setupMessage, provider, setupMessage });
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
