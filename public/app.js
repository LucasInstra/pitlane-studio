import { categories, FINAL_FRAME, MAX_PHOTO_BYTES, MAX_REFERENCE_PHOTOS, PHOTO_TYPES } from './catalog.js';

const byId = (id) => document.getElementById(id);
const options = byId('options');
const photoInput = byId('photo');
const referenceInput = byId('references');
const angleOptions = byId('angle-options');
const renderButton = byId('render');
const sheetButton = byId('render-sheet');
const build = byId('build');
const vehicle = byId('vehicle');
let photo;
let references = [];
let sourceUrl;
const resultUrls = new Map();
const viewButtons = document.querySelectorAll('[data-view]');
let renderingEnabled = false;
let provider;
let acceptsWebp = true;
let engineMessage = 'Checking render engine…';
let rendering = null;
let loadingPhoto = false;

for (const category of categories) {
  const field = document.createElement('fieldset');
  field.className = `category ${category.id}`;
  const legend = document.createElement('legend');
  legend.textContent = category.label;
  field.append(legend);
  const choices = document.createElement('div');
  choices.className = 'choices';
  for (const option of category.options) {
    const label = document.createElement('label');
    label.className = 'choice';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = category.id;
    input.value = option.id;
    input.checked = option.id === 'original';
    label.append(input);
    if (category.id === 'paint') {
      const swatch = document.createElement('i');
      swatch.className = 'swatch';
      if (option.hex) swatch.style.backgroundColor = option.hex;
      label.append(swatch);
    }
    label.append(option.label);
    choices.append(label);
  }
  field.append(choices);
  options.append(field);
}

function updateControls(message) {
  const changes = options.querySelectorAll('input:checked:not([value="original"])').length;
  byId('mod-count').textContent = `${changes} ${changes === 1 ? 'mod' : 'mods'}`;
  const busy = Boolean(rendering) || loadingPhoto;
  options.disabled = Boolean(rendering);
  photoInput.disabled = busy;
  referenceInput.disabled = busy || !photo;
  byId('final-views').disabled = busy;
  byId('clear-references').disabled = busy;
  renderButton.disabled = busy || !renderingEnabled || !photo || !changes;
  sheetButton.disabled = renderButton.disabled;
  byId('render-label').textContent = rendering === 'preview' ? 'Rendering preview…' : 'Render preview';
  byId('sheet-label').textContent = rendering === 'sheet' ? 'Rendering final…' : 'Render final';
  const views = 1 + selectedAngles().length;
  byId('layout-help').textContent = views === 1 ? '16:9 final: the main photo’s angle only. Add and select a real rear photo to include a rear view.'
    : `16:9 final: ${views} photographed views in one PNG, using one image edit.`;
  if (!message) {
    if (!renderingEnabled) message = engineMessage;
    else if (!photo) message = 'Load a client car photo to start.';
    else if (!changes) message = 'Select at least one change to render.';
    else message = `Rendering sends ${references.length ? 'these photos' : 'this photo'} and the build sheet to ${provider}.`;
  }
  byId('render-help').textContent = message;
}

function showView(view) {
  const result = resultUrls.get(view);
  vehicle.src = result || sourceUrl;
  byId('download').hidden = view === 'sources';
  if (view === 'sources') {
    vehicle.alt = 'Unedited source photos in the same layout as the final';
    byId('view-stamp').textContent = 'Source views';
  } else if (result) {
    const sheet = view === 'sheet';
    vehicle.alt = sheet ? 'Final studio render of the customized client car' : 'Studio preview of the customized client car';
    byId('view-stamp').textContent = sheet ? 'Studio final' : 'AI concept';
    byId('download').href = result;
    byId('download').download = sheet ? 'pitlane-studio-sheet.png' : 'pitlane-concept.png';
  } else {
    vehicle.alt = 'Original client car photo';
    byId('view-stamp').textContent = 'Source photo';
  }
  for (const button of viewButtons) {
    const target = button.dataset.view;
    button.hidden = target !== 'original' && !resultUrls.has(target);
    button.setAttribute('aria-pressed', String(target === view));
  }
}

function clearRenders(views = resultUrls.keys()) {
  for (const view of views) {
    const url = resultUrls.get(view);
    if (url) URL.revokeObjectURL(url);
    resultUrls.delete(view);
  }
  byId('result-tools').hidden = !resultUrls.size;
  byId('download').removeAttribute('href');
  if (sourceUrl) showView(resultUrls.has('preview') ? 'preview' : 'original');
}

async function photoDimensions(file) {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error('Choose a JPG, PNG or WebP image.');
  if (file.size > MAX_PHOTO_BYTES) throw new Error('This photo exceeds 8 MB. Choose a smaller image.');
  const bitmap = await createImageBitmap(file);
  try {
    return `${bitmap.width} × ${bitmap.height} px`;
  } finally {
    bitmap.close();
  }
}

async function imageForEdit(file) {
  if (acceptsWebp || file.type !== 'image/webp') return file;
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    // Keep converted photos within the upload limit, including large phone images.
    const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.95));
    if (!jpeg || jpeg.size > MAX_PHOTO_BYTES) throw new Error('Could not convert this WebP. Try a JPEG or PNG instead.');
    return new File([jpeg], 'car.jpg', { type: 'image/jpeg' });
  } finally {
    bitmap.close();
  }
}

function updateReferenceList() {
  byId('reference-tools').hidden = !photo;
  byId('reference-detail').textContent = references.length ? `${references.length} extra ${references.length === 1 ? 'photo' : 'photos'} loaded.`
    : 'For a rear view, add a real rear photo of this car. Choose up to three photos together.';
  byId('reference-label').textContent = references.length ? 'Replace photos' : 'Add photos';
  byId('clear-references').hidden = !references.length;
  byId('final-views').hidden = !references.length;
  for (const img of angleOptions.querySelectorAll('img')) URL.revokeObjectURL(img.src);
  angleOptions.replaceChildren();
  references.forEach((file, index) => {
    const label = document.createElement('label');
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.value = String(index);
    const image = document.createElement('img');
    image.src = URL.createObjectURL(file);
    image.alt = '';
    label.append(check, image, file.name);
    angleOptions.append(label);
  });
}

function selectedAngles() {
  return Array.from(angleOptions.querySelectorAll('input:checked'), input => references[Number(input.value)]);
}

// Give the editor real pixels at every requested camera angle rather than a list of views to invent.
async function createSourceLayout(files) {
  const split = files.length === 4 ? 2 : 1;
  const rows = files.length === 2 ? [files] : [files.slice(0, split), files.slice(split)];
  const { width, height, background } = FINAL_FRAME;
  const gap = 4;
  const cellHeight = (height - gap * (rows.length - 1)) / rows.length;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  let y = 0;
  for (const row of rows) {
    const cellWidth = (width - gap * (row.length - 1)) / row.length;
    let x = 0;
    for (const file of row) {
      const bitmap = await createImageBitmap(file);
      try {
        const scale = Math.min(cellWidth / bitmap.width, cellHeight / bitmap.height);
        const w = bitmap.width * scale;
        const h = bitmap.height * scale;
        ctx.fillStyle = background;
        ctx.fillRect(x, y, cellWidth, cellHeight);
        ctx.drawImage(bitmap, x + (cellWidth - w) / 2, y + (cellHeight - h) / 2, w, h);
      } finally {
        bitmap.close();
      }
      x += cellWidth + gap;
    }
    y += cellHeight + gap;
  }
  const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.94));
  if (!jpeg || jpeg.size > MAX_PHOTO_BYTES) throw new Error('Could not prepare this photo layout. Try smaller photos.');
  return new File([jpeg], 'source-layout.jpg', { type: 'image/jpeg' });
}

async function loadPhotos(event) {
  const input = event.currentTarget;
  const files = Array.from(input.files);
  if (!files.length) return;
  input.value = '';
  byId('photo-error').textContent = '';
  loadingPhoto = true;
  updateControls();
  try {
    if (input === photoInput) {
      const file = files[0];
      const dimensions = await photoDimensions(file);
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      photo = file;
      sourceUrl = URL.createObjectURL(file);
      references = [];
      byId('viewport').classList.add('has-photo');
      byId('photo-name').textContent = file.name;
      byId('photo-detail').textContent = `${dimensions} · Source photo`;
      byId('load-label').textContent = 'Replace photo';
    } else {
      if (files.length > MAX_REFERENCE_PHOTOS) throw new Error('Choose at most three additional photos.');
      for (const file of files) await photoDimensions(file);
      references = files;
    }
    updateReferenceList();
    clearRenders();
  } catch (error) {
    byId('photo-error').textContent = error.name === 'InvalidStateError' ? 'This photo could not be opened.' : error.message;
  } finally {
    loadingPhoto = false;
    updateControls();
  }
}

photoInput.addEventListener('change', loadPhotos);
referenceInput.addEventListener('change', loadPhotos);
angleOptions.addEventListener('change', () => {
  clearRenders(['sheet', 'sources']);
  updateControls();
});
byId('clear-references').addEventListener('click', () => {
  references = [];
  byId('photo-error').textContent = '';
  updateReferenceList();
  clearRenders();
  updateControls();
});

options.addEventListener('change', () => {
  clearRenders();
  updateControls();
});
for (const button of viewButtons) button.addEventListener('click', () => showView(button.dataset.view));

build.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (renderButton.disabled) return;
  const output = event.submitter?.value || 'preview';
  const request = new FormData(build);
  request.set('output', output);
  rendering = output;
  updateControls(output === 'sheet' ? 'Creating your final studio image…' : 'Creating your studio preview…');
  let message;
  try {
    const angles = output === 'sheet' ? selectedAngles() : [];
    const layout = angles.length ? await createSourceLayout([photo, ...angles]) : null;
    if (layout) request.set('layout', layout);
    request.set('photo', await imageForEdit(photo));
    for (const reference of references) {
      request.append(angles.includes(reference) ? 'angle' : 'reference', await imageForEdit(reference));
    }
    const response = await fetch('/api/render', { method: 'POST', body: request });
    if (!response.ok) {
      const detail = await response.json();
      throw new Error(detail.error || 'The concept could not be rendered.');
    }
    const blob = await response.blob();
    const previous = resultUrls.get(output);
    if (previous) URL.revokeObjectURL(previous);
    resultUrls.set(output, URL.createObjectURL(blob));
    if (layout) {
      const previousLayout = resultUrls.get('sources');
      if (previousLayout) URL.revokeObjectURL(previousLayout);
      resultUrls.set('sources', URL.createObjectURL(layout));
    }
    byId('result-tools').hidden = false;
    showView(output);
    message = output === 'sheet' ? 'Studio final ready. Compare the bodywork, lamps and badges with your photos before sharing.' : 'Concept ready. Compare it with the original or download the PNG.';
  } catch (error) {
    message = error instanceof TypeError ? 'Connection lost. Check the studio server and try again.' : error.message;
  } finally {
    rendering = null;
    updateControls(message);
  }
});

try {
  const response = await fetch('/api/status');
  if (!response.ok) throw new Error();
  const status = await response.json();
  renderingEnabled = status.renderingEnabled;
  provider = status.provider;
  acceptsWebp = status.acceptsWebp !== false;
  engineMessage = status.setupMessage;
} catch {
  engineMessage = 'Render engine offline. Restart the studio and refresh.';
}
updateControls();

const themeToggle = byId('theme-toggle');
function showTheme() {
  const dark = document.documentElement.dataset.theme === 'dark';
  themeToggle.setAttribute('aria-pressed', String(dark));
  themeToggle.textContent = dark ? 'Light mode' : 'Dark mode';
}
themeToggle.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('pitlane-theme', theme); } catch {}
  showTheme();
});
showTheme();
