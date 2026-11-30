import { categories, MAX_PHOTO_BYTES, PHOTO_TYPES } from './catalog.js';

const byId = (id) => document.getElementById(id);
const options = byId('options');
const photoInput = byId('photo');
const renderButton = byId('render');
const build = byId('build');
const vehicle = byId('vehicle');
let photo;
let sourceUrl;
let conceptUrl;
let renderingEnabled = false;
let provider;
let engineMessage = 'Checking render engine…';
let rendering = false;
let loadSequence = 0;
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
  options.disabled = rendering;
  photoInput.disabled = rendering;
  renderButton.disabled = rendering || loadingPhoto || !renderingEnabled || !photo || !changes;
  byId('render-label').textContent = rendering ? 'Rendering…' : 'Render concept';
  if (!message) {
    if (!renderingEnabled) message = engineMessage;
    else if (!photo) message = 'Load a client car photo to start.';
    else if (!changes) message = 'Select at least one change to render.';
    else message = `Rendering sends this photo and build sheet to ${provider}.`;
  }
  byId('render-help').textContent = message;
}

function showView(concept) {
  vehicle.src = concept ? conceptUrl : sourceUrl;
  vehicle.alt = concept ? 'AI concept with the selected customizations' : 'Original client car photo';
  byId('view-stamp').textContent = concept ? 'AI concept' : 'Source photo';
  byId('original-view').setAttribute('aria-pressed', String(!concept));
  byId('concept-view').setAttribute('aria-pressed', String(concept));
}

function clearConcept() {
  if (conceptUrl) URL.revokeObjectURL(conceptUrl);
  conceptUrl = null;
  byId('result-tools').hidden = true;
  byId('download').removeAttribute('href');
  if (sourceUrl) showView(false);
}

photoInput.addEventListener('change', async () => {
  const file = photoInput.files[0];
  if (!file) return;
  const sequence = ++loadSequence;
  photoInput.value = '';
  byId('photo-error').textContent = '';
  loadingPhoto = true;
  updateControls();
  let url;
  try {
    if (!PHOTO_TYPES.includes(file.type)) throw new Error('Choose a JPG, PNG or WebP image.');
    if (file.size > MAX_PHOTO_BYTES) throw new Error('This photo exceeds 8 MB. Choose a smaller image.');
    url = URL.createObjectURL(file);
    const probe = new Image();
    probe.src = url;
    await probe.decode();
    if (sequence !== loadSequence) return;
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    photo = file;
    sourceUrl = url;
    url = null;
    clearConcept();
    byId('viewport').classList.add('has-photo');
    byId('photo-name').textContent = file.name;
    byId('photo-detail').textContent = `${probe.naturalWidth} × ${probe.naturalHeight} px · Source photo`;
    byId('load-label').textContent = 'Replace photo';
  } catch (error) {
    if (sequence === loadSequence) {
      byId('photo-error').textContent = error.name === 'EncodingError' ? 'This photo could not be opened.' : error.message;
    }
  } finally {
    if (url) URL.revokeObjectURL(url);
    if (sequence === loadSequence) {
      loadingPhoto = false;
      updateControls();
    }
  }
});

options.addEventListener('change', () => {
  clearConcept();
  updateControls();
});
byId('original-view').addEventListener('click', () => showView(false));
byId('concept-view').addEventListener('click', () => showView(true));

build.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (renderButton.disabled) return;
  const request = new FormData(build);
  request.set('photo', photo);
  rendering = true;
  updateControls('Creating your concept. This may take a few minutes.');
  let message;
  try {
    const response = await fetch('/api/render', { method: 'POST', body: request });
    if (!response.ok) {
      const detail = await response.json();
      throw new Error(detail.error || 'The concept could not be rendered.');
    }
    const blob = await response.blob();
    clearConcept();
    conceptUrl = URL.createObjectURL(blob);
    byId('download').href = conceptUrl;
    byId('result-tools').hidden = false;
    showView(true);
    message = 'Concept ready. Compare it with the original or download the PNG.';
  } catch (error) {
    message = error instanceof TypeError ? 'Connection lost. Check the studio server and try again.' : error.message;
  } finally {
    rendering = false;
    updateControls(message);
  }
});

try {
  const response = await fetch('/api/status');
  if (!response.ok) throw new Error();
  const status = await response.json();
  renderingEnabled = status.renderingEnabled;
  provider = status.provider;
  engineMessage = status.setupMessage;
} catch {
  engineMessage = 'Render engine offline. Restart the studio and refresh.';
}
updateControls();
