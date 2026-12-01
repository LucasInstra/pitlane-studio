import { categories, MAX_PHOTO_BYTES, MAX_REFERENCE_PHOTOS, PHOTO_TYPES } from './catalog.js';

const byId = (id) => document.getElementById(id);
const options = byId('options');
const photoInput = byId('photo');
const referenceInput = byId('references');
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
  byId('clear-references').disabled = busy;
  renderButton.disabled = busy || !renderingEnabled || !photo || !changes;
  sheetButton.disabled = renderButton.disabled;
  byId('render-label').textContent = rendering === 'preview' ? 'Rendering preview…' : 'Render preview';
  byId('sheet-label').textContent = rendering === 'sheet' ? 'Rendering final…' : 'Render final';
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
  if (result) {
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

function clearRenders() {
  for (const url of resultUrls.values()) URL.revokeObjectURL(url);
  resultUrls.clear();
  byId('result-tools').hidden = true;
  byId('download').removeAttribute('href');
  if (sourceUrl) showView('original');
}

async function photoDimensions(file) {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error('Choose a JPG, PNG or WebP image.');
  if (file.size > MAX_PHOTO_BYTES) throw new Error('This photo exceeds 8 MB. Choose a smaller image.');
  const url = URL.createObjectURL(file);
  try {
    const probe = new Image();
    probe.src = url;
    await probe.decode();
    return `${probe.naturalWidth} × ${probe.naturalHeight} px`;
  } finally {
    URL.revokeObjectURL(url);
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
  byId('reference-detail').textContent = references.length ? references.map(file => file.name).join(' · ')
    : 'Choose side and rear photos together. Unseen details are inferred.';
  byId('reference-label').textContent = references.length ? 'Replace angles' : 'Add angles';
  byId('clear-references').hidden = !references.length;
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
      if (files.length > MAX_REFERENCE_PHOTOS) throw new Error('Choose at most two reference photos.');
      for (const file of files) await photoDimensions(file);
      references = files;
    }
    updateReferenceList();
    clearRenders();
  } catch (error) {
    byId('photo-error').textContent = error.name === 'EncodingError' ? 'This photo could not be opened.' : error.message;
  } finally {
    loadingPhoto = false;
    updateControls();
  }
}

photoInput.addEventListener('change', loadPhotos);
referenceInput.addEventListener('change', loadPhotos);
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
    request.set('photo', await imageForEdit(photo));
    for (const reference of references) request.append('reference', await imageForEdit(reference));
    const response = await fetch('/api/render', { method: 'POST', body: request });
    if (!response.ok) {
      const detail = await response.json();
      throw new Error(detail.error || 'The concept could not be rendered.');
    }
    const blob = await response.blob();
    const previous = resultUrls.get(output);
    if (previous) URL.revokeObjectURL(previous);
    resultUrls.set(output, URL.createObjectURL(blob));
    byId('result-tools').hidden = false;
    showView(output);
    message = output === 'sheet' ? 'Studio final ready. Download the PNG.' : 'Concept ready. Compare it with the original or download the PNG.';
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
