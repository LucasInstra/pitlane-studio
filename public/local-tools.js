// Dev tools, loaded only by /dev.html; the normal design bay at / never loads this file.
// - a floating DEV panel (bottom left): apply the fixed test build or a saved one, save the
//   current build under a name, delete a saved one (saved builds live in this browser's localStorage);
// - "Copy log": copies one image with the original, the preview and the final (when made) and the
//   build written out, ready to paste into a chat (image only, so the chat keeps the picture).
import { BODY_STYLES, categories } from './catalog.js';

const TEST_BUILD = {
  finish: 'gloss',
  livery: 'roof',
  tint: 'dark',
  wheels: 'ten-spoke',
  rim: 'white',
  front: 'lip',
  skirts: 'skirts',
  diffuser: 'street',
  spoiler: 'lip',
  exhaust: 'dual',
  stance: 'street'
};

const byId = (id) => document.getElementById(id);
const STORE_KEY = 'pitlane-dev-builds';
const TEST_ID = '__test__';

function applyBuild(build, name) {
  const options = byId('options');
  // Every part back to Original, then the build on top.
  for (const input of options.querySelectorAll('input[type=radio][value=original]')) input.checked = true;
  for (const box of options.querySelectorAll('input[type=checkbox]')) box.checked = false;
  for (const [category, value] of Object.entries(build)) {
    if (value === 'original') continue;
    const input = options.querySelector(`input[name="${category}"][value="${value}"]`);
    if (!input) {
      console.warn(`${name}: ${category}.${value} is not in the catalog`);
      continue;
    }
    input.checked = true;
  }
  // One change event lets the design bay refresh its menu, summary and buttons.
  options.querySelector('input[type=radio]:checked').dispatchEvent(new Event('change', { bubbles: true }));
}

// ---- Saved builds (localStorage, this browser only) ------------------------------------

function savedBuilds() {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY)) ?? {};
  } catch {
    return {};
  }
}

const storeBuilds = (builds) => localStorage.setItem(STORE_KEY, JSON.stringify(builds));

function currentBuild() {
  const form = byId('build');
  const build = {};
  for (const { id } of categories) {
    const value = form.elements[id]?.value;
    if (value && value !== 'original') build[id] = value;
  }
  for (const box of form.querySelectorAll('#options input[type=checkbox]:checked')) build[box.name] = box.value;
  return build;
}

function fillPicker(select, selected) {
  const builds = savedBuilds();
  select.replaceChildren(new Option('Test build', TEST_ID));
  for (const name of Object.keys(builds).sort((a, b) => a.localeCompare(b))) select.add(new Option(name, name));
  select.value = selected && (selected === TEST_ID || builds[selected]) ? selected : TEST_ID;
  byId('dev-delete').disabled = select.value === TEST_ID;
}

function addDevPanel() {
  if (byId('dev-panel')) return;
  const panel = document.createElement('aside');
  panel.id = 'dev-panel';
  panel.setAttribute('aria-label', 'Local dev tools');
  panel.style.cssText = [
    'position:fixed', 'left:64px', 'bottom:12px', 'z-index:1000', 'display:flex', 'align-items:center', 'gap:.6rem',
    'padding:.5rem .75rem', 'border:1px dashed var(--line-strong)', 'border-radius:10px',
    'background:var(--card)', 'color:var(--ink)', 'font-size:.8rem', 'box-shadow:0 2px 10px #0002'
  ].join(';');
  panel.innerHTML = `
    <strong style="color:var(--accent-text);letter-spacing:.05em">DEV</strong>
    <select id="dev-builds" aria-label="Build" style="font:inherit;color:inherit;background:var(--card);border:1px solid var(--line);border-radius:6px;padding:.2rem .3rem;max-width:14rem"></select>
    <button type="button" class="text-button" id="dev-apply">Apply</button>
    <button type="button" class="text-button" id="dev-save">Save build</button>
    <button type="button" class="text-button" id="dev-delete">Delete</button>`;
  document.body.append(panel);
  const select = byId('dev-builds');
  fillPicker(select);
  select.addEventListener('change', () => { byId('dev-delete').disabled = select.value === TEST_ID; });
  byId('dev-apply').addEventListener('click', () => {
    if (select.value === TEST_ID) applyBuild(TEST_BUILD, 'Test build');
    else applyBuild(savedBuilds()[select.value] ?? {}, select.value);
  });
  byId('dev-save').addEventListener('click', () => {
    const build = currentBuild();
    if (!Object.keys(build).length) {
      alert('Choose at least one part before saving.');
      return;
    }
    const name = prompt('Name for this build:', select.value === TEST_ID ? '' : select.value)?.trim();
    if (!name) return;
    const builds = savedBuilds();
    if (builds[name] && !confirm(`Replace the saved build "${name}"?`)) return;
    builds[name] = build;
    storeBuilds(builds);
    fillPicker(select, name);
  });
  byId('dev-delete').addEventListener('click', () => {
    const name = select.value;
    if (name === TEST_ID || !confirm(`Delete the saved build "${name}"?`)) return;
    const builds = savedBuilds();
    delete builds[name];
    storeBuilds(builds);
    fillPicker(select);
  });
}

// ---- Copy log ---------------------------------------------------------------------------

const viewButton = (view) => document.querySelector(`#result-tools [data-view="${view}"]`);
const available = (view) => Boolean(viewButton(view)) && !viewButton(view).hidden && !viewButton(view).disabled;

// Switch the design bay to a view just long enough to read the image it shows, then go back.
function imageOf(view) {
  const current = document.querySelector('#result-tools [data-view][aria-pressed=true]')?.dataset.view ?? 'original';
  viewButton(view).click();
  const src = byId('vehicle').src;
  viewButton(current).click();
  return src;
}

// Every render made so far: the preview and the final, in that order. The original is the
// source sheet when the final was built from several photos.
function pickViews() {
  const renders = ['preview', 'sheet'].filter(available);
  const original = renders.includes('sheet') && available('sources') ? 'sources' : 'original';
  return { renders, original };
}

const RENDER_LABELS = { preview: 'PREVIEW', sheet: 'FINAL' };
// The design bay lists the renders made with a build that has since changed.
const earlierBuild = (view) => (byId('result-tools')?.dataset.outdated ?? '').split(' ').includes(view);

function buildText(renders) {
  const form = byId('build');
  const parts = categories
    .map((category) => {
      const option = category.options.find(({ id }) => id === form.elements[category.id]?.value);
      const toggled = category.toggle && form.elements[`${category.id}-${category.toggle.id}`]?.checked;
      if (toggled) return `${category.label}: ${option?.label ?? 'Original'} · ${category.toggle.label}`;
      return option && option.id !== 'original' ? `${category.label}: ${option.label}` : null;
    })
    .filter(Boolean);
  const body = BODY_STYLES.find(({ id }) => id === byId('body-style')?.value)?.label ?? 'n/a';
  const vehicle = byId('vehicle-name')?.value.trim() || '—';
  const photoCount = Math.max(1, document.querySelectorAll('.photo-tile').length);
  const plan = document.querySelector('input[name=plan]:checked')?.value;
  const final = photoCount < 2 ? 'single photo' : plan === 'four' ? 'Four views' : 'Your photos';
  const lines = [
    `Pitlane Studio log — ${new Date().toLocaleString()}`,
    `Renders: ${renders.map((view) => (view === 'sheet' ? 'Final' : 'Preview')).join(' + ')} · Photos: ${photoCount} · Final mode: ${final}`,
    `Body style: ${body} · Make and model: ${vehicle}`
  ];
  const panelPlan = byId('panel-plan');
  if (panelPlan && !panelPlan.hidden && panelPlan.textContent) lines.push(panelPlan.textContent);
  if (renders.some(earlierBuild)) lines.push('Renders marked EARLIER BUILD were made before the build below was changed.');
  lines.push('', 'Build:', ...(parts.length ? parts.map((line) => `- ${line}`) : ['- (stock)']));
  return lines.join('\n');
}

async function loadImage(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

// Original and every render side by side, the build written underneath, on one PNG.
async function composeLog(panels, text) {
  const images = await Promise.all(panels.map(({ src }) => loadImage(src)));
  const panelWidth = panels.length > 2 ? 800 : 960;
  const gap = 16;
  const pad = 24;
  const sizes = images.map((image) => ({ w: panelWidth, h: Math.round(image.naturalHeight * panelWidth / image.naturalWidth) }));
  const imagesHeight = Math.max(...sizes.map(({ h }) => h));
  const lines = text.split('\n');
  const lineHeight = 30;
  const width = pad * 2 + panelWidth * panels.length + gap * (panels.length - 1);
  const height = pad + 32 + imagesHeight + pad + lines.length * lineHeight + pad;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#1a211f';
  ctx.font = '600 22px system-ui, sans-serif';
  const top = pad + 32;
  panels.forEach(({ label }, index) => {
    const left = pad + index * (panelWidth + gap);
    ctx.fillText(label, left, pad + 22);
    ctx.drawImage(images[index], left, top, sizes[index].w, sizes[index].h);
  });
  ctx.font = '20px ui-monospace, Consolas, monospace';
  lines.forEach((line, index) => ctx.fillText(line, pad, top + imagesHeight + pad + 22 + index * lineHeight));
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('empty canvas'))), 'image/png'));
}

function flash(button, label) {
  button.textContent = label;
  setTimeout(() => { button.textContent = 'Copy log'; }, 2000);
}

function copyLog(event) {
  const button = event.currentTarget;
  const { renders, original } = pickViews();
  if (!renders.length) {
    flash(button, 'Render first');
    return;
  }
  const text = buildText(renders);
  const panels = [
    { label: 'ORIGINAL', src: imageOf(original) },
    ...renders.map((view) => ({ label: `${RENDER_LABELS[view]}${earlierBuild(view) ? ' · EARLIER BUILD' : ''}`, src: imageOf(view) }))
  ];
  const png = composeLog(panels, text);
  // The clipboard write starts inside the click, with promises, so the browser keeps the permission.
  // Image only: with a text copy alongside, chat inputs paste the text and drop the image.
  // The build is already written on the image.
  navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]).then(() => flash(button, 'Log copied'), async (error) => {
    // Fallback: save the log image so it can still be dragged into the chat.
    console.warn('Copy log: clipboard failed, downloading instead', error);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await png);
    link.download = `pitlane-log-${Date.now()}.png`;
    link.click();
    URL.revokeObjectURL(link.href);
    flash(button, 'Saved as PNG');
  });
}

// ---- Buttons ----------------------------------------------------------------------------

function addButtons() {
  addDevPanel();
  const download = byId('download');
  if (download && !byId('copy-log')) {
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'copy-log';
    button.className = 'ghost-button';
    button.textContent = 'Copy log';
    button.title = 'Local only: copies the original, the preview and the final (when made) and the build as one image';
    button.addEventListener('click', copyLog);
    download.before(button);
  }
}

// app.js builds the menu on load; wait until the parts exist.
const ready = () => document.querySelector('#options input[type=radio]');
if (ready()) addButtons();
else new MutationObserver((_, observer) => {
  if (!ready()) return;
  observer.disconnect();
  addButtons();
}).observe(document.body, { childList: true, subtree: true });
