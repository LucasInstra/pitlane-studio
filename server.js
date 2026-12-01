import { exec } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { BODY_STYLES, FINAL_FRAME, FOUR_VIEW_PANELS, MAX_PHOTO_BYTES, MAX_REFERENCE_PHOTOS, MAX_VEHICLE_NAME, PHOTO_TYPES, VIEW_ANGLES } from './public/catalog.js';

// The browser always loads the current catalog, so the server must validate against the same
// file: reload the build-sheet choices whenever catalog.js changes, without a restart.
const catalogUrl = new URL('./public/catalog.js', import.meta.url);
let catalog = { version: 0, categories: [] };
async function currentCategories() {
  const { mtimeMs } = await stat(catalogUrl);
  if (mtimeMs !== catalog.version) {
    const { categories } = await import(`${catalogUrl.href}?v=${mtimeMs}`);
    catalog = { version: mtimeMs, categories };
  }
  return catalog.categories;
}

const port = Number(process.env.PORT || 3000);
const apiKey = process.env.OPENAI_API_KEY?.trim();
const useMai = ['AZURE_MAI_RESOURCE', 'AZURE_MAI_DEPLOYMENT', 'AZURE_MAI_PREVIEW_DEPLOYMENT', 'AZURE_MAI_API_KEY'].some(key => process.env[key]?.trim());
const prefix = useMai ? 'AZURE_MAI' : 'AZURE_OPENAI';
const azureApiKey = process.env[`${prefix}_API_KEY`]?.trim();
const azureResource = process.env[`${prefix}_RESOURCE`]?.trim() || '';
const azureDeployment = process.env[`${prefix}_DEPLOYMENT`]?.trim() || (useMai ? 'MAI-Image-2.7' : '');
const useAzure = Boolean(azureResource || azureDeployment || azureApiKey);
const provider = useAzure ? 'Azure AI Foundry' : 'OpenAI';
const finalModel = useAzure ? azureDeployment : process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2';
const previewModel = useMai ? process.env.AZURE_MAI_PREVIEW_DEPLOYMENT?.trim() || 'MAI-Image-2.7-Flash' : finalModel;
const imageQuality = process.env.IMAGE_QUALITY?.trim() || 'low';
const azureApi = useMai ? `${azureResource}.services.ai.azure.com/mai` : `${azureResource}.openai.azure.com/openai`;
const editsUrl = useAzure ? `https://${azureApi}/v1/images/edits` : 'https://api.openai.com/v1/images/edits';
const runCommand = promisify(exec);
const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/catalog.js', ['catalog.js', 'text/javascript; charset=utf-8']],
  ['/studio.css', ['studio.css', 'text/css; charset=utf-8']],
  ['/coupe.svg', ['coupe.svg', 'image/svg+xml']],
  ['/logo.svg', ['logo.svg', 'image/svg+xml']]
]);

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function configurationIssue() {
  if (!useMai && !['low', 'medium', 'high'].includes(imageQuality)) {
    return 'Set IMAGE_QUALITY to low, medium or high in .env, then restart.';
  }
  if (useAzure) {
    if (!/^[a-z0-9-]+$/i.test(azureResource) || !azureDeployment) {
      return `Set ${prefix}_RESOURCE to the resource subdomain and ${prefix}_DEPLOYMENT to the deployment name in .env, then restart.`;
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
    if (total > (2 + MAX_REFERENCE_PHOTOS) * MAX_PHOTO_BYTES + 16 * 1024) {
      throw new RequestError(413, 'The upload exceeds the limit for the source photos and their layout.');
    }
    chunks.push(chunk);
  }
  try {
    return await new Response(Buffer.concat(chunks), { headers: { 'Content-Type': contentType } }).formData();
  } catch {
    throw new RequestError(400, 'Could not read the upload. Choose the photo again.');
  }
}

// A four-view plan lists the 2×2 panels in sheet order as `photo:<angle>` or `generate:<angle>`.
// Every angle appears once, so the model is never asked to draw the same side twice.
function readViewPlan(form, photoCount) {
  const entries = form.getAll('panel');
  if (!entries.length) return null;
  if (entries.length !== FOUR_VIEW_PANELS.length) throw new RequestError(400, 'A four-view final needs exactly four panels.');
  const plan = entries.map((entry) => {
    const [kind, id] = String(entry).split(':');
    const angle = VIEW_ANGLES.find((candidate) => candidate.id === id);
    if (!['photo', 'generate'].includes(kind) || !angle) throw new RequestError(400, 'Choose a valid angle for every panel.');
    return { kind, angle };
  });
  if (new Set(plan.map(({ angle }) => angle.id)).size !== plan.length) throw new RequestError(400, 'Each panel needs a different angle.');
  if (plan.filter(({ kind }) => kind === 'photo').length !== photoCount) {
    throw new RequestError(400, 'The four-view plan must place every selected photo exactly once.');
  }
  if (!plan.some(({ kind }) => kind === 'generate')) throw new RequestError(400, 'A four-view plan needs at least one generated panel.');
  return plan;
}

function describePanels(plan) {
  return plan.map(({ kind, angle }, index) => `- ${FOUR_VIEW_PANELS[index]}: ${kind === 'photo'
    ? `photographed. Keep the client's photo as framed, a ${angle.prompt}.`
    : `empty. Render this same car, with the same build, in a ${angle.prompt}, keeping the body style, door count and proportions shown in the photographed panels.`}`).join('\n');
}

// The body style and the optional make and model keep the model from drifting toward another
// shape, which matters most in generated panels. The name is free text, so only plain name
// characters reach the prompt.
function describeVehicle(form) {
  const style = BODY_STYLES.find(({ id }) => id === (form.get('body') ?? 'auto'));
  if (!style) throw new RequestError(400, 'Choose a valid body style.');
  const name = String(form.get('vehicle') ?? '').replace(/[^\p{L}\p{N} .,'!&+()/-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_VEHICLE_NAME);
  const lines = [];
  if (name) lines.push(`The car is a ${name}. Match the real body shape, proportions and details of that model and generation.`);
  lines.push(style.prompt
    ? `Its body style is a ${style.prompt}. Keep exactly this body style and door count in every view; never turn it into another body style.`
    : 'Identify the body style (hatchback, sedan, wagon, SUV, coupe, pickup or van) and the number of doors from the photographs, and keep exactly that body style and door count in every view; never turn it into another body style.');
  return lines.join(' ');
}

async function buildPrompt(form, output, viewCount, plan = null) {
  const vehicle = describeVehicle(form);
  const edits = [];
  for (const category of await currentCategories()) {
    const option = category.options.find(({ id }) => id === form.get(category.id));
    if (!option) throw new RequestError(400, `Choose a valid ${category.label.toLowerCase()}.`);
    if (option.id !== 'original') edits.push(`${category.id}.${option.id}`);
  }
  if (!edits.length) throw new RequestError(400, 'Choose at least one change to render.');
  let markdown;
  try {
    markdown = await readFile(new URL('./IMAGE_PROMPT.md', import.meta.url), 'utf8');
  } catch {
    throw new RequestError(500, 'Could not read IMAGE_PROMPT.md in the project folder.');
  }
  // Splitting on headings keeps the contributor notes out of the model input.
  const parts = markdown.split(/^#{2,3} +([^\r\n]+)\r?$/gm);
  const sections = new Map();
  for (let i = 1; i < parts.length; i += 2) {
    const heading = parts[i].trim();
    if (sections.has(heading)) throw new RequestError(500, `Duplicate heading in IMAGE_PROMPT.md: ${heading}`);
    sections.set(heading, parts[i + 1].trim());
  }
  const layout = plan ? 'Final four views' : output === 'sheet' ? 'Final' : 'Preview';
  const text = (heading) => {
    const body = sections.get(heading);
    if (!body) throw new RequestError(500, `Missing or empty section in IMAGE_PROMPT.md: ${heading}`);
    return body.replaceAll('{{view_count}}', String(viewCount)).replaceAll('{{change_count}}', String(edits.length))
      .replaceAll('{{panel_list}}', plan ? describePanels(plan) : '').replaceAll('{{vehicle}}', vehicle);
  };
  // Numbered changes are easier for the model to apply and check one by one than a run of paragraphs.
  const changes = edits.map((heading, index) => `${index + 1}. ${text(heading)}`).join('\n');
  return [text('Shared'), text(layout), text('Selected changes'), changes, text('Checklist')].join('\n\n');
}

async function frameFinalPng(bytes) {
  const image = sharp(bytes);
  const { format, width, height, orientation } = await image.metadata();
  if (!['png', 'jpeg', 'webp'].includes(format)) throw new Error('Unsupported raster image.');
  if (format === 'png' && width === FINAL_FRAME.width && height === FINAL_FRAME.height && (!orientation || orientation === 1)) return bytes;
  return image.autoOrient().resize(FINAL_FRAME.width, FINAL_FRAME.height, {
    fit: 'contain', background: FINAL_FRAME.background
  }).png().toBuffer();
}

async function renderCar(req, res) {
  const issue = configurationIssue();
  if (issue) throw new RequestError(503, issue);
  const form = await readForm(req);
  const output = form.get('output') ?? 'preview';
  if (!['preview', 'sheet'].includes(output)) throw new RequestError(400, 'Choose a preview or a studio sheet.');
  const references = form.getAll('reference');
  const angles = form.getAll('angle');
  const layouts = form.getAll('layout');
  if (angles.length + references.length > MAX_REFERENCE_PHOTOS) throw new RequestError(400, 'Choose at most three additional photos.');
  const plan = readViewPlan(form, 1 + angles.length);
  const multiView = angles.length > 0 || Boolean(plan);
  if (multiView && output !== 'sheet') throw new RequestError(400, 'Select additional output angles only for a final.');
  if (layouts.length !== (multiView ? 1 : 0)) {
    throw new RequestError(400, 'A multi-view final requires one source layout and its photographed angles.');
  }
  // The model edits the first image. Only the studio-selected photos in the layout count as output views.
  const photos = [...layouts, form.get('photo'), ...angles, ...references];
  for (const photo of photos) {
    if (!(photo instanceof File) || !PHOTO_TYPES.includes(photo.type) || !photo.size) {
      throw new RequestError(400, 'Choose JPEG, PNG or WebP car photos.');
    }
    if (useMai && photo.type === 'image/webp') throw new RequestError(415, 'MAI requires JPEG or PNG. Load the WebP in the design bay to convert it.');
    if (photo.size > MAX_PHOTO_BYTES) throw new RequestError(413, 'Each photo must be no larger than 8 MB.');
  }

  const edit = new FormData();
  edit.set('prompt', await buildPrompt(form, output, plan ? plan.length : 1 + angles.length, plan));
  if (output === 'sheet') {
    try {
      const source = await frameFinalPng(Buffer.from(await photos[0].arrayBuffer()));
      photos[0] = new Blob([source], { type: 'image/png' });
    } catch {
      throw new RequestError(400, 'Could not open the main image for the 16:9 final. Choose it again.');
    }
  }
  const imageField = useMai || photos.length === 1 ? 'image' : 'image[]';
  const primaryName = multiView ? 'source-layout' : 'car';
  photos.forEach((photo, index) => {
    const name = index === 0 ? primaryName : `reference-${index}`;
    edit.append(imageField, photo, `${name}.${photo.type.split('/')[1]}`);
  });
  const model = output === 'preview' ? previewModel : finalModel;
  edit.set('model', model);
  if (!useMai) {
    edit.set('n', '1');
    edit.set('size', 'auto');
    edit.set('quality', imageQuality);
    edit.set('output_format', 'png');
  }

  let result;
  try {
    const headers = await imageServiceHeaders();
    const response = await fetch(editsUrl, {
      method: 'POST', headers, body: edit, redirect: 'error',
      signal: AbortSignal.timeout(240_000)
    });
    if (!response.ok) {
      if (useAzure && [401, 403].includes(response.status)) {
        if (azureApiKey) throw new RequestError(502, `Azure denied the edit. Check that ${prefix}_API_KEY belongs to the configured resource and key access is enabled.`);
        throw new RequestError(502, 'Azure denied the edit. Check the az login account and its inference access to this Foundry resource.');
      }
      if (useAzure && response.status === 404) throw new RequestError(502, `Azure could not find the image deployment “${model}”. Check the resource and deployment names in .env.`);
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
  let png = Buffer.from(image, 'base64');
  if (output === 'sheet') {
    try {
      png = await frameFinalPng(png);
    } catch {
      throw new RequestError(502, 'The image service returned an unreadable final image.');
    }
  }
  res.writeHead(200, { 'Content-Type': 'image/png' });
  res.end(png);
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
      sendJson(res, 200, { renderingEnabled: !setupMessage, provider, model: finalModel, previewModel, acceptsWebp: !useMai, setupMessage });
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
