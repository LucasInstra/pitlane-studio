import { bodyKitIcons } from './body-kit-art.js';
import { vehicleSide, vehicleSpoiler, vehicleTop } from './vehicle-art.js';
import { buildViewPlan, layoutCells } from './views.js';
import { BODY_STYLES, categories, groups, FINAL_FRAME, FOUR_VIEW_PANELS, MAX_EDIT_IMAGES, MAX_VEHICLE_NAME, VIEW_ANGLES, MAX_PHOTO_BYTES, MAX_REFERENCE_PHOTOS, PHOTO_TYPES } from './catalog.js';

const byId = (id) => document.getElementById(id);
// Form field of a category toggle, for example "spoiler-black".
const toggleName = (category) => `${category.id}-${category.toggle.id}`;
const options = byId('options');
const photoInput = byId('photo');
const angleOptions = byId('angle-options');
const renderButton = byId('render');
const sheetButton = byId('render-sheet');
const build = byId('build');
const vehicle = byId('vehicle');
const bodyStyle = byId('body-style');
const vehicleName = byId('vehicle-name');
let photo;
let references = [];
let sourceUrl;
const resultUrls = new Map();
const viewButtons = document.querySelectorAll('[data-view]');
const sampleVehicle = {
  src: '/studio-coupe.webp',
  alt: 'Factory-stock red Mazda RX-7 FD, shown from the front three-quarter angle'
};
let renderingEnabled = false;
let vehicleRecognition = false;
let detectingVehicle = false;
let vehicleDetected = false;
let bodyTouched = false;
let photosMismatch = false;
let photosOverride = false;
// A conservative gate: a false block is worse than a missed warning, so only a strong answer flips it.
const SAME_MODEL_MIN = 0.35;
let acceptsWebp = true;
let engineMessage = 'Checking render engine…';
let rendering = null;
let loadingPhoto = false;

// The diagrams inherit the theme's metal and outline colors. Finish samples, glass and
// titanium tips keep their material colors in both themes.
let iconCount = 0;
const uid = (name) => `icon-${name}-${++iconCount}`;
const svg = (body, box = '0 0 32 32') => `<svg viewBox="${box}" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const masked = (holes, shape) => {
  const id = uid('mask');
  return `<mask id="${id}" maskUnits="userSpaceOnUse"><rect x="-4" y="-4" width="72" height="72" fill="#fff"/>${holes}</mask><g mask="url(#${id})">${shape}</g>`;
};
const polar = (r, deg) => {
  const a = (deg - 90) * Math.PI / 180;
  return `${(16 + r * Math.cos(a)).toFixed(2)} ${(16 + r * Math.sin(a)).toFixed(2)}`;
};
const around = (count, draw) => Array.from({ length: count }, (_, i) => draw(i * 360 / count)).join('');

// Paint spheres: same diffuse body, different specular response.
const sphere = (contrast, extra = '') => {
  const shade = uid('shade');
  const [lit, dark] = contrast === 'flat' ? ['#7d8a85', '#4a5551'] : ['#9aa8a2', '#27302d'];
  return svg(`<defs><radialGradient id="${shade}" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="${lit}"/><stop offset="1" stop-color="${dark}"/></radialGradient></defs>`
    + `<circle cx="16" cy="16" r="12.5" fill="url(#${shade})" stroke="none"/>${extra}`
    + '<circle cx="16" cy="16" r="12.5" stroke-width=".8" opacity=".35"/>');
};
const softGlow = () => {
  const glow = uid('glow');
  return `<defs><radialGradient id="${glow}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><ellipse cx="12.4" cy="11" rx="7.5" ry="6" fill="url(#${glow})" stroke="none"/>`;
};

// Wheels: rubber, machined rim lip, then the spoke pattern.
const wheel = (face) => svg('<circle cx="16" cy="16" r="13.2" fill="var(--part-metal)" fill-opacity=".44" stroke-width="2.4"/>'
  + '<circle cx="16" cy="16" r="11.1" stroke-width=".85"/><path d="M8.7 5.8a12.5 12.5 0 0 1 7.3-2.4" stroke="var(--card)" stroke-width=".7"/>' + face);
const hub = (r = 3.2) => masked('<circle cx="16" cy="16" r="1.1" fill="#000"/>', `<circle cx="16" cy="16" r="${r}" fill="currentColor" stroke="none"/>`);

const brakeCaliper = (color) => svg('<circle cx="14" cy="16" r="11" fill="var(--part-metal)" stroke-width="1.1"/>'
  + '<circle cx="14" cy="16" r="7.7" stroke-width=".7"/><circle cx="14" cy="16" r="3.1" fill="var(--card)" stroke-width="1"/>'
  + '<path d="m14 11.2.01 0m4.6 3.4.01 0m-1.7 5.5.01 0m-5.8 0 .01 0m-1.7-5.5.01 0" stroke-width="1.2"/>'
  + `<path d="M22 7h3.8l3.2 3v12l-3.2 3H22v-4.2l1.4-1.6v-6.4L22 11.2Z" fill="${color ?? 'var(--card)'}" stroke-width="1.2"/>`
  + '<path d="M26.4 12.7v6.6" stroke-width="1.1"/>');

const ACCENT_STROKE = 'stroke="var(--accent-text)"';
// Tint: the upper side of a car (roof, pillars, beltline and the top of the doors) with its glass
// in fixed tones, so a darker tint reads darker in either theme. Clear glass keeps its reflections;
// through light film the seats still show, through dark film they do not.
const TINT_BOX = '0 0 64 30';
const SIDE_GLASS = 'M9.4 21.4L16.4 11.6Q19 8.8 25 8.6H41Q48.4 8.8 54.6 15.2L58.2 21.4Z';
const tintSide = (glassFill, seatOpacity) => svg(`<path d="${SIDE_GLASS}" fill="${glassFill}" stroke="none"/>`
  // Headrests behind the glass.
  + `<path d="M28.6 21.4v-5.2q0-1.6 1.6-1.6h1q1.4 0 1.4 1.6v5.2Z M46.2 21.4v-4.8q0-1.6 1.6-1.6h1q1.4 0 1.4 1.6v4.8Z" fill="#3a4046" fill-opacity="${seatOpacity}" stroke="none"/>`
  + '<path d="M16.6 19.6L22.4 12.2M20.4 19.6L25.4 13.4" stroke="#fff" stroke-width="1" opacity=".7"/>'
  // Roof arc, A and C pillars, B pillar, beltline and the door shut lines below it.
  + '<path d="M3.6 21.6L13.6 9.4Q17.4 5.4 25 5.2H41.4Q50.6 5.4 58.6 13.6L62.4 21.6" stroke-width="1.8"/>'
  + `<path d="${SIDE_GLASS}" stroke-width="1.3"/>`
  + '<path d="M35.6 8.6V21.4" stroke-width="2.4"/><path d="M1.6 21.8H63" stroke-width="1.5"/>'
  + '<path d="M9 21.8Q8 26 10.4 29.6M36.4 21.8Q36 26 37.4 29.6" stroke-width="1.3"/>', TINT_BOX);

// Wheel size: the overall diameter stays put while the rim grows and the sidewall thins.
const sized = (rim, dashed = false) => svg(`<circle cx="16" cy="16" r="${((13.8 + rim) / 2).toFixed(2)}" stroke-width="${(13.8 - rim).toFixed(2)}" opacity=".85"/>`
  + `<circle cx="16" cy="16" r="${(rim - .5).toFixed(2)}" stroke-width="1.3" ${dashed ? 'stroke-dasharray="2 1.8"' : ACCENT_STROKE}/>`
  + around(5, (a) => `<path d="M${polar(2.4, a)}L${polar(rim - 1.3, a)}" stroke-width="1.5"/>`) + '<circle cx="16" cy="16" r="1.5" fill="currentColor" stroke="none"/>');

// Tyres: a fixed dark tyre so a white wall or red line reads in either theme.
const tyre = (sidewall = '', dashed = false) => svg('<circle cx="16" cy="16" r="11.2" stroke="#262c2b" stroke-width="5"/>'
  + `<circle cx="16" cy="16" r="13.7" stroke-width=".9"${dashed ? ' stroke-dasharray="2 1.8"' : ' opacity=".5"'}/>`
  + '<circle cx="16" cy="16" r="8.2" fill="currentColor" stroke="none" opacity=".22"/>'
  + around(5, (a) => `<path d="M${polar(2.2, a)}L${polar(7.6, a)}" stroke-width="1.4"/>`) + sidewall);
const lettering = [-48, -36, -24, -12, 0, 12, 24, 36, 48].flatMap((a) => [a, a + 180])
  .map((a) => `<path d="M${polar(11.2, a - 3.6)}L${polar(11.2, a + 3.6)}" stroke="#f4f4f0" stroke-width="1.5"/>`).join('');

// The axle and wheels are enough to explain camber and track width.
const wheelAlignment = ({ camber = 0, offset = 0, guides = false } = {}) => {
  const wheels = [[25 - offset, camber], [85 + offset, -camber]];
  return svg('<path d="M10 39h90" stroke-width="1" opacity=".45"/>'
    + '<path d="M29 22h52" stroke-width="3"/><circle cx="55" cy="22" r="4" fill="var(--part-metal)" stroke-width="1.5"/>'
    + (guides ? '<path d="M25 6v32m60-32v32" stroke-width="1" stroke-dasharray="2 2" opacity=".5"/>' : '')
    + wheels.map(([x, angle]) => `<g transform="translate(${x} 38) rotate(${angle})">`
      + '<rect x="-5" y="-28" width="10" height="27" rx="2.5" fill="#263244" stroke-width="1.3"/>'
      + `<path d="M0-23v17" ${camber || offset ? ACCENT_STROKE : 'stroke="#a8b4c7"'} stroke-width="2.2"/></g>`).join(''), '0 0 110 46');
};

const profileArt = {
  'livery.original': (profile) => vehicleSide(profile),
  'livery.stripes': (profile) => vehicleTop(profile, 'stripes'),
  'livery.side': (profile) => vehicleSide(profile, { stripe: true }),
  'livery.roof': (profile) => vehicleTop(profile, 'roof'),
  // Spoilers on the rear half of the chosen body style, so a hatchback shows its roof spoiler.
  ...Object.fromEntries(['original', 'lip', 'ducktail', 'roof', 'wing']
    .map((part) => [`spoiler.${part}`, (profile) => vehicleSpoiler(profile, part)])),
};
const profileCards = [];
function updateProfileArt() {
  // The empty default shows sedan diagrams until the user picks a body style.
  const profile = bodyStyle.value || 'sedan';
  for (const { art, draw } of profileCards) art.innerHTML = draw(profile);
  updateRearOptions();
}

// Options that only exist on one rear shape (a ducktail needs a trunk lid) hide on the other;
// a hidden choice that was selected falls back to Original.
function updateRearOptions() {
  const rear = BODY_STYLES.find(({ id }) => id === bodyStyle.value)?.rear;
  for (const category of categories) {
    for (const option of category.options.filter((choice) => choice.rear)) {
      const input = options.querySelector(`input[name="${category.id}"][value="${option.id}"]`);
      if (!input) continue;
      const fits = !rear || rear === option.rear;
      input.closest('.choice').hidden = !fits;
      if (!fits && input.checked) {
        options.querySelector(`input[name="${category.id}"][value="original"]`).checked = true;
        options.dispatchEvent(new Event('change'));
      }
    }
  }
}

const icons = {
  'finish.original': svg('<circle cx="16" cy="16" r="12" stroke-width="1.5" stroke-dasharray="2.6 2.6"/>'),
  'finish.gloss': sphere('full', '<rect x="7.6" y="7.4" width="8.6" height="4.2" rx="2.1" fill="#fff" stroke="none" transform="rotate(-32 11.9 9.5)"/>'
    + '<circle cx="18.6" cy="8.2" r="1.1" fill="#fff" stroke="none"/><path d="M24.6 18.4a9 9 0 0 1-6.8 7" stroke="#fff" stroke-width="1.2" opacity=".55"/>'),
  'finish.satin': sphere('full', softGlow()),
  'finish.matte': sphere('flat'),
  'tint.original': tintSide('#e7eef1', .55),
  'tint.light': tintSide('#a3adb3', .35),
  'tint.dark': tintSide('#30363b', 0),
  'wheels.original': wheel('<circle cx="16" cy="16" r="6.6" stroke-width="1.3" stroke-dasharray="2 2"/>'),
  'wheels.five-spoke': wheel(around(5, (a) => `<path d="M${polar(3, a - 22)}L${polar(10.4, a - 9)}L${polar(10.4, a + 9)}L${polar(3, a + 22)}z" fill="currentColor" stroke="none"/>`) + hub()),
  'wheels.ten-spoke': wheel(around(10, (a) => `<path d="M${polar(3, a)}L${polar(10.4, a)}" stroke-width="1.5"/>`) + hub()),
  'wheels.y-spoke': wheel(around(5, (a) => `<path d="M${polar(3, a)}L${polar(6.4, a)}L${polar(10.4, a - 12)}M${polar(6.4, a)}L${polar(10.4, a + 12)}" stroke-width="1.5"/>`) + hub()),
  'wheels.mesh': wheel('<circle cx="16" cy="16" r="8.4" stroke-width=".7" opacity=".7"/>'
    + around(12, (a) => `<path d="M${polar(3, a)}L${polar(10.6, a + 30)}M${polar(3, a)}L${polar(10.6, a - 30)}" stroke-width=".75"/>`) + hub(3.4)),
  'wheels.turbofan': wheel(masked(around(12, (a) => `<path d="M${polar(4.6, a)}Q${polar(8.4, a + 4)} ${polar(9.6, a + 30)}" stroke="#000" stroke-width="1.5"/>`) + '<circle cx="16" cy="16" r="1.1" fill="#000"/>',
    '<circle cx="16" cy="16" r="10.2" fill="currentColor" stroke="none"/>') + '<circle cx="16" cy="16" r="3.6" stroke-width=".9"/>'),
  'wheels.deep-dish': wheel('<circle cx="16" cy="16" r="9.3" stroke-width="2.4" opacity=".45"/><circle cx="16" cy="16" r="7.4" stroke-width="1"/>'
    + around(6, (a) => `<path d="M${polar(2.6, a)}L${polar(6.9, a)}" stroke-width="1.6"/>`) + hub(2.6)),
  'size.original': sized(8, true),
  'size.plus1': sized(9),
  'size.plus2': sized(10),
  'size.plus3': sized(11),
  'tyres.original': tyre('', true),
  'tyres.letters': tyre(lettering),
  'tyres.redline': tyre('<circle cx="16" cy="16" r="9.4" stroke="#d8402f" stroke-width="1.1"/>'),
  'tyres.whitewall': tyre('<circle cx="16" cy="16" r="11.1" stroke="#f4f4f0" stroke-width="2.6"/>'),
  'camber.original': wheelAlignment(),
  'camber.mild': wheelAlignment({ camber: 7, guides: true }),
  'camber.aggressive': wheelAlignment({ camber: 16, guides: true }),
  'fitment.original': wheelAlignment({ guides: true }),
  'fitment.flush': wheelAlignment({ offset: 4, guides: true }),
  'fitment.wide': wheelAlignment({ offset: 8, guides: true })
};
const WIDE_ICONS = new Set(['livery', 'tint', 'stance', 'camber', 'fitment']);

// The build sheet works like a garage menu: pick a group, then a part tab, and that part's
// options appear below as cards. Every radio stays in the form, so hidden tabs still submit.
const groupBar = document.createElement('div');
groupBar.className = 'menu-groups';
groupBar.setAttribute('role', 'group');
groupBar.setAttribute('aria-label', 'Part groups');
const tabBar = document.createElement('div');
tabBar.className = 'menu-tabs';
tabBar.setAttribute('role', 'tablist');
tabBar.setAttribute('aria-label', 'Parts');
const panels = document.createElement('div');
panels.className = 'menu-panels';
options.append(groupBar, tabBar, panels);

for (const group of groups) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.group = group.id;
  const name = document.createElement('span');
  name.textContent = group.label;
  const count = document.createElement('b');
  count.className = 'group-count';
  button.append(name, count);
  button.addEventListener('click', () => showCategory(categories.find((category) => category.group === group.id).id));
  groupBar.append(button);
}

for (const category of categories) {
  const tab = document.createElement('button');
  tab.type = 'button';
  tab.id = `tab-${category.id}`;
  tab.dataset.category = category.id;
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', `panel-${category.id}`);
  tab.textContent = category.tab;
  tab.title = category.label;
  tab.addEventListener('click', () => showCategory(category.id));
  tabBar.append(tab);

  const panel = document.createElement('div');
  panel.id = `panel-${category.id}`;
  panel.className = `menu-panel ${category.id}`;
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', tab.id);
  const field = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.className = 'visually-hidden';
  legend.textContent = category.label;
  const choices = document.createElement('div');
  const kit = category.group === 'kit';
  choices.className = `choices${kit || WIDE_ICONS.has(category.id) ? ' wide' : ''}${kit ? ' kit' : ''}`;
  for (const option of category.options) {
    const label = document.createElement('label');
    label.className = 'choice';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = category.id;
    input.value = option.id;
    input.checked = option.id === 'original';
    const art = document.createElement('span');
    art.className = 'card-art';
    const key = `${category.id}.${option.id}`;
    const draw = category.id === 'stance'
      ? (profile) => vehicleSide(profile, { heightDelta: option.deltaMm })
      : profileArt[key];
    const icon = bodyKitIcons[key] ?? icons[key];
    if (draw) profileCards.push({ art, draw });
    else if (category.id === 'calipers') art.innerHTML = brakeCaliper(option.hex);
    else if (icon) art.innerHTML = icon;
    else if (category.swatches) {
      const swatch = document.createElement('i');
      swatch.className = 'swatch';
      if (option.hex) swatch.style.backgroundColor = option.hex;
      art.append(swatch);
    }
    const name = document.createElement('span');
    name.className = 'card-name';
    name.textContent = option.label;
    label.append(input, art, name);
    choices.append(label);
  }
  field.append(legend, choices);
  // A category toggle (the spoiler's Gloss black) sits under its choices as a checkbox.
  if (category.toggle) {
    const toggle = document.createElement('label');
    toggle.className = 'choice-toggle';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.name = toggleName(category);
    box.value = 'on';
    toggle.append(box, category.toggle.label);
    field.append(toggle);
  }
  panel.append(field);
  panels.append(panel);
}

let activeCategory = categories[0].id;
function showCategory(id, focus = false) {
  activeCategory = id;
  const { group } = categories.find((category) => category.id === id);
  for (const button of groupBar.children) button.setAttribute('aria-pressed', String(button.dataset.group === group));
  for (const tab of tabBar.children) {
    const category = categories.find((candidate) => candidate.id === tab.dataset.category);
    const selected = category.id === id;
    tab.hidden = category.group !== group;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focus) tab.focus();
  }
  for (const panel of panels.children) panel.hidden = panel.id !== `panel-${id}`;
}

// Arrow keys step through every part in catalog order, crossing into the next group like a game menu.
tabBar.addEventListener('keydown', (event) => {
  const index = categories.findIndex(({ id }) => id === activeCategory);
  const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: categories.length - 1 }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  showCategory(categories[(next + categories.length) % categories.length].id, true);
});

// A toggle reads as part of its category ("Roof · Gloss black"), never as a separate part.
function fittedParts() {
  return categories.map((category) => {
    const value = build.elements[category.id].value;
    const option = category.options.find(({ id }) => id === value);
    const toggled = category.toggle && build.elements[toggleName(category)]?.checked;
    if (!toggled) return { category, option };
    return { category, option: { ...option, id: `${option.id}+${category.toggle.id}`, label: `${option.label} · ${category.toggle.label}` } };
  }).filter(({ option }) => option && option.id !== 'original');
}

// Tabs and groups carry a fitted marker, and the summary lists every change across all tabs.
function updateMenu() {
  const fitted = fittedParts();
  for (const tab of tabBar.children) tab.classList.toggle('fitted', fitted.some(({ category }) => category.id === tab.dataset.category));
  for (const button of groupBar.children) {
    const count = fitted.filter(({ category }) => category.group === button.dataset.group).length;
    button.querySelector('.group-count').textContent = count ? String(count) : '';
  }
  byId('build-summary').replaceChildren(...fitted.map(({ category, option }) => {
    const item = document.createElement('li');
    const jump = document.createElement('button');
    jump.type = 'button';
    const part = document.createElement('span');
    part.textContent = category.label;
    jump.append(part, option.label);
    jump.addEventListener('click', () => showCategory(category.id, true));
    item.append(jump);
    return item;
  }));
  byId('summary-empty').hidden = fitted.length > 0;
  byId('copy-build').hidden = !fitted.length;
}

byId('copy-build').addEventListener('click', async (event) => {
  const button = event.currentTarget;
  const lines = fittedParts().map(({ category, option }) => `${category.label}: ${option.label}`);
  try {
    await navigator.clipboard.writeText(['Pitlane Studio build', ...lines].join('\n'));
    button.textContent = 'Copied';
  } catch {
    button.textContent = 'Copy failed';
  }
  setTimeout(() => { button.textContent = 'Copy list'; }, 1600);
});
showCategory(activeCategory);

function updateControls(message) {
  const changes = fittedParts().length;
  byId('mod-count').textContent = `${changes} ${changes === 1 ? 'mod' : 'mods'}`;
  updateMenu();
  const busy = Boolean(rendering) || loadingPhoto;
  // Lock the parts during a render but keep the tabs browsable.
  for (const input of options.querySelectorAll('input')) input.disabled = Boolean(rendering);
  photoInput.disabled = byId('more-photos').disabled = busy;
  byId('final-views').disabled = busy;
  byId('body-style').disabled = byId('vehicle-name').disabled = Boolean(rendering);
  byId('detect-vehicle').disabled = busy || detectingVehicle || !photo;
  byId('keep-photos').hidden = !photosMismatch;
  renderButton.disabled = busy || !renderingEnabled || !photo || !changes || photosMismatch;
  const plan = viewPlan();
  sheetButton.disabled = renderButton.disabled || Boolean(plan?.error);
  byId('render-label').textContent = rendering === 'preview' ? 'Rendering preview…' : 'Render preview';
  byId('sheet-label').textContent = rendering === 'sheet' ? 'Rendering final…' : 'Render final';
  const views = 1 + selectedAngles().length;
  const generated = plan?.panels?.filter(({ kind }) => kind === 'generate').length ?? 0;
  byId('layout-help').textContent = !photo ? 'Finals are 16:9 landscape PNGs.'
    : plan?.error ? `Final: ${plan.error}`
    : generated ? `Final: 2×2 sheet, ${views} of your photos and ${generated} drawn ${generated === 1 ? 'view' : 'views'}.`
      : views === 1 ? 'Final: 16:9 from this photo. Add photos for more angles.'
        : `Final: your ${views} photos in one 16:9 sheet.`;
  if (!message) {
    if (!renderingEnabled) message = engineMessage;
    else if (!photo) message = 'Load a client car photo to start.';
    else if (photosMismatch) message = 'These photos look like different car models. Fix the set or use "They are the same car".';
    else if (!changes) message = 'Select at least one change to render.';
    else {
      // The model is told never to invent an unseen angle, so rear parts need a photo of the rear.
      const rear = fittedParts().filter(({ category }) => category.rearOnly).map(({ category }) => category.label.toLowerCase());
      const rearPanel = plan?.panels?.some(({ angle }) => angle.id.startsWith('rear'));
      message = rear.length && !rearPanel
        ? `Ready to render. ${rear.join(' and ')} only show if a photo shows the rear of the car.`.replace(/\. ./, (c) => c.toUpperCase())
        : 'Ready to render.';
    }
  }
  byId('render-help').textContent = message;
}

let currentView = 'original';
// Compare uses the last render opened (preview or final); with only one render, that one.
let compareTarget = 'preview';
const compareSource = () => [compareTarget, 'preview', 'sheet'].find((view) => resultUrls.has(view)) ?? null;
const viewExists = (view) => view === 'original' || (view === 'compare' ? Boolean(compareSource()) : resultUrls.has(view));

// Renders stay when the build changes; each remembers the build it was made with, so the
// design bay can say when one shows an earlier build.
const renderBuilds = new Map();
// Read the checked parts directly: during a render they are disabled, and a disabled input is left
// out of FormData, which would make a fresh render look outdated.
const buildSignature = () => [...options.querySelectorAll('input:checked')].map(({ name, value }) => `${name}=${value}`).join('&')
  + `|${bodyStyle.value}|${vehicleName.value.trim()}`;
const outdated = (view) => renderBuilds.has(view) && renderBuilds.get(view) !== buildSignature();
// Before any photo the sample image stays; afterwards the current view is redrawn with fresh labels.
const refreshView = () => { if (sourceUrl) showView(currentView); };

function showView(view) {
  currentView = view;
  if (view === 'preview' || view === 'sheet') compareTarget = view;
  // Compare lays the original over the chosen render, split by a draggable handle. A final made
  // from several photos is compared with its source sheet, which has the same layout.
  const target = view === 'compare' ? compareSource() : null;
  const comparing = Boolean(target);
  const result = resultUrls.get(target ?? view);
  vehicle.src = result || sourceUrl;
  byId('before').hidden = !comparing;
  byId('compare').hidden = !comparing;
  byId('view-stamp').hidden = comparing;
  if (comparing) byId('before').src = target === 'sheet' && resultUrls.has('sources') ? resultUrls.get('sources') : sourceUrl;
  else byId('before').removeAttribute('src');
  const earlier = (name) => (outdated(target ?? view) ? `${name} · earlier build` : name);
  if (comparing) byId('compare').querySelector('.after-tag').textContent = earlier(target === 'sheet' ? 'Final' : 'Preview');
  // Read by the dev page's Copy log, so a log never pairs a render with a build it was not made with.
  byId('result-tools').dataset.outdated = ['preview', 'sheet'].filter(outdated).join(' ');
  // Download only what is on screen: a render, never the unedited photo or source sheet.
  const downloadable = Boolean(result) && view !== 'sources';
  byId('download').hidden = !downloadable;
  if (!downloadable) byId('download').removeAttribute('href');
  if (comparing) {
    vehicle.alt = target === 'sheet' ? 'Final studio render of the customized client car, compared with the original photos'
      : 'Studio preview of the customized client car, compared with the original photo';
    byId('download').href = result;
    byId('download').download = target === 'sheet' ? 'pitlane-studio-sheet.png' : 'pitlane-concept.png';
  } else if (view === 'sources') {
    vehicle.alt = 'Unedited source photos in the same layout as the final';
    byId('view-stamp').textContent = 'Source views';
  } else if (result) {
    const sheet = view === 'sheet';
    vehicle.alt = sheet ? 'Final studio render of the customized client car' : 'Studio preview of the customized client car';
    byId('view-stamp').textContent = earlier(sheet ? 'Studio final' : 'AI concept');
    byId('download').href = result;
    byId('download').download = sheet ? 'pitlane-studio-sheet.png' : 'pitlane-concept.png';
  } else {
    vehicle.alt = 'Original client car photo';
    byId('view-stamp').textContent = 'Source photo';
  }
  for (const button of viewButtons) {
    const target = button.dataset.view;
    button.hidden = !viewExists(target);
    button.setAttribute('aria-pressed', String(target === view));
  }
}

const split = byId('split');
split.addEventListener('input', () => byId('viewport').style.setProperty('--split', `${split.value}%`));

function clearRenders(views = resultUrls.keys()) {
  for (const view of views) {
    const url = resultUrls.get(view);
    if (url) URL.revokeObjectURL(url);
    resultUrls.delete(view);
    renderBuilds.delete(view);
  }
  byId('result-tools').hidden = !resultUrls.size;
  byId('download').removeAttribute('href');
  // Stay on the current view when it survived (for example Source views after a part change).
  if (sourceUrl) showView(viewExists(currentView) ? currentView : resultUrls.has('preview') ? 'preview' : 'original');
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

// The client's photos, in upload order. One of them is the preview photo (`photo`); the others
// (`references`) join it in the final, and travel with a preview as detail references.
let photos = [];
let mainIndex = 0;
const photoUrls = new Map();
const photoSizes = new Map();

function selectPhotos() {
  photo = photos[mainIndex];
  references = photos.filter((_, index) => index !== mainIndex);
  sourceUrl = photo ? photoUrls.get(photo) : undefined;
  byId('viewport').classList.toggle('has-photo', Boolean(photo));
  if (!photo) {
    vehicle.src = sampleVehicle.src;
    vehicle.alt = sampleVehicle.alt;
    byId('view-stamp').textContent = 'Sample concept';
  }
  byId('photo-name').textContent = photos.length > 1 ? `${photos.length} client photos` : photo?.name ?? 'Client car photos';
  byId('photo-detail').textContent = photo
    ? `${photos.length > 1 ? `Preview photo: ${photo.name} · ` : ''}${photoSizes.get(photo)}`
    : 'JPG, PNG or WebP · up to 8 MB each · up to 4 photos of the same car. Whole car in frame, wheels visible.';
  // Loading is the first step; once photos are in, rendering is the main action, so replacing them steps back.
  const loadLabel = byId('load-label');
  loadLabel.textContent = photos.length ? 'Replace photos' : 'Load photos';
  loadLabel.classList.toggle('load', !photos.length);
  loadLabel.classList.toggle('secondary', photos.length > 0);
  byId('more-photos').hidden = byId('add-photos').hidden = !photos.length || photos.length >= 1 + MAX_REFERENCE_PHOTOS;
}

// Every photo is part of the final. With more than one, the studio picks the preview photo,
// and for Four views the camera angle of each.
function selectedAngles() {
  return photos.length > 1 ? references : [];
}

// The optional make and model tools only make sense with a photo loaded, and the detect button
// only when the studio has a decision model configured.
function updateVehicleTools() {
  byId('vehicle-name-field').hidden = !photo;
  byId('vehicle-detect').hidden = !photo || !vehicleRecognition;
  if (!photo) byId('vehicle-suggestions').hidden = true;
}

// One row per photo: thumbnail, name, preview choice, camera angle (Four views) and remove.
function updateReferenceList() {
  updateVehicleTools();
  byId('final-views').hidden = photos.length < 2;
  angleOptions.replaceChildren();
  if (photos.length < 2) return;
  photos.forEach((file, index) => {
    const row = document.createElement('div');
    row.className = 'view-row';
    const image = document.createElement('img');
    image.alt = '';
    image.src = photoUrls.get(file);
    const name = document.createElement('p');
    name.textContent = file.name;
    const main = document.createElement('label');
    main.className = 'view-use';
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'main-photo';
    radio.setAttribute('aria-label', `Use ${file.name} for the preview`);
    radio.checked = index === mainIndex;
    radio.addEventListener('change', () => {
      mainIndex = index;
      photosChanged();
    });
    main.append(radio, 'Preview');
    const select = document.createElement('select');
    select.className = 'view-angle';
    select.setAttribute('aria-label', `Camera angle of ${file.name}`);
    for (const angle of VIEW_ANGLES) select.add(new Option(angle.label, angle.id));
    select.dataset.file = String(index);
    select.addEventListener('change', () => {
      angleChoice.set(file, select.value);
      previewLayout();
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'view-remove';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Remove ${file.name}`);
    remove.addEventListener('click', () => removePhoto(index));
    row.append(image, name, main, select, remove);
    angleOptions.append(row);
  });
}

// Four views: each photo keeps the angle the studio assigns (guessed from its file name at
// first); views.js fills the remaining panels so no angle appears twice.
const angleChoice = new Map();
const planMode = () => document.querySelector('input[name=plan]:checked')?.value || 'photos';
const fourViewsAvailable = () => photos.length > 1 && photos.length < FOUR_VIEW_PANELS.length;

function viewPlan() {
  if (planMode() !== 'four' || !fourViewsAvailable()) return null;
  return buildViewPlan([photo, ...references], angleChoice);
}

// What the source sheet contains: null cells stay empty for the model to fill. A single photo
// needs no sheet; it keeps its own proportions.
function layoutSpec() {
  if (photos.length < 2) return null;
  const plan = viewPlan();
  if (plan?.error) return null;
  if (plan) return { files: plan.panels.map(({ file }) => file) };
  return { files: [photo, ...references] };
}

function renderPanelPlan() {
  const available = fourViewsAvailable();
  const fourInput = document.querySelector('.plan-options input[value=four]');
  fourInput.disabled = !available;
  fourInput.closest('label').hidden = !available;
  if (!available && fourInput.checked) document.querySelector('.plan-options input[value=photos]').checked = true;
  const four = planMode() === 'four' && available;
  const plan = viewPlan();
  angleOptions.classList.toggle('four', four);
  byId('views-help').textContent = four
    ? 'Set the camera angle of each photo. The model draws the missing angles; they are an estimate, so check lamps, badges and trim before sharing.'
    : photos.length >= FOUR_VIEW_PANELS.length
      ? 'The final shows your four photos in a 2×2 sheet.'
      : 'The final shows your photos side by side, or choose Four views to let the model complete a 2×2 sheet.';
  for (const select of angleOptions.querySelectorAll('select')) {
    const file = photos[Number(select.dataset.file)];
    select.hidden = !four;
    if (angleChoice.has(file)) select.value = angleChoice.get(file);
  }
  const summary = byId('panel-plan');
  summary.hidden = !four;
  summary.classList.toggle('error', Boolean(plan?.error));
  summary.textContent = !four ? '' : plan?.error
    || `The model generates: ${plan.panels.filter(({ kind }) => kind === 'generate').map(({ angle }) => angle.label).join(', ')}.`;
}

// Give the editor real pixels at every requested camera angle rather than a list of views to invent.
async function createSourceLayout(files) {
  const { width, height, background } = FINAL_FRAME;
  const gap = 4;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const cells = layoutCells(files.length, width, height, gap);
  for (const [index, file] of files.entries()) {
    const { x, y, w: cellWidth, h: cellHeight } = cells[index];
    // An empty panel stays plain studio gray for the model to fill.
    if (!file) continue;
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(cellWidth / bitmap.width, cellHeight / bitmap.height);
      const w = bitmap.width * scale;
      const h = bitmap.height * scale;
      ctx.drawImage(bitmap, x + (cellWidth - w) / 2, y + (cellHeight - h) / 2, w, h);
    } finally {
      bitmap.close();
    }
  }
  const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.94));
  if (!jpeg || jpeg.size > MAX_PHOTO_BYTES) throw new Error('Could not prepare this photo layout. Try smaller photos.');
  return new File([jpeg], 'source-layout.jpg', { type: 'image/jpeg' });
}

// Any change to the photo set invalidates every render and redraws the list and sheet.
function photosChanged() {
  selectPhotos();
  updateReferenceList();
  clearRenders();
  previewLayout();
}

function removePhoto(index) {
  const [file] = photos.splice(index, 1);
  URL.revokeObjectURL(photoUrls.get(file));
  photoUrls.delete(file);
  photoSizes.delete(file);
  angleChoice.delete(file);
  if (mainIndex >= photos.length || index < mainIndex) mainIndex = Math.max(0, mainIndex - 1);
  photosOverride = false;
  photosChanged();
  if (photos.length > 1 && vehicleRecognition) void detectVehicle({ checkPhotos: true });
  else {
    photosMismatch = false;
    byId('photo-error').textContent = '';
    updateControls();
  }
}

async function loadPhotos(event) {
  const input = event.currentTarget;
  const files = Array.from(input.files);
  if (!files.length) return;
  input.value = '';
  const replaced = input !== byId('more-photos');
  if (replaced) photosMismatch = false;
  photosOverride = false;
  byId('photo-error').textContent = '';
  loadingPhoto = true;
  updateControls();
  let loaded = false;
  try {
    // Load photos replaces the set; Add photo appends to it. Either way the car has at most four.
    const adding = !replaced;
    const limit = 1 + MAX_REFERENCE_PHOTOS;
    if ((adding ? photos.length : 0) + files.length > limit) {
      throw new Error(adding ? `Up to ${limit} photos per car: add at most ${limit - photos.length} more.` : `Choose at most ${limit} photos of the same car.`);
    }
    const sizes = [];
    for (const file of files) sizes.push(await photoDimensions(file));
    if (adding) photos = [...photos, ...files];
    else {
      for (const url of photoUrls.values()) URL.revokeObjectURL(url);
      photoUrls.clear();
      photoSizes.clear();
      angleChoice.clear();
      photos = files;
      mainIndex = 0;
      // A name and body filled by detection belong to the replaced photo, not to the new one.
      byId('vehicle-help').textContent = '';
      byId('vehicle-suggestions').hidden = true;
      byId('vehicle-models').replaceChildren();
      if (vehicleDetected) vehicleName.value = '';
      vehicleDetected = false;
      bodyStyle.value = '';
      bodyTouched = false;
      updateProfileArt();
    }
    files.forEach((file, index) => {
      photoUrls.set(file, URL.createObjectURL(file));
      photoSizes.set(file, sizes[index]);
    });
    photosChanged();
    loaded = true;
  } catch (error) {
    byId('photo-error').textContent = error.name === 'InvalidStateError' ? 'This photo could not be opened.' : error.message;
  } finally {
    loadingPhoto = false;
    updateControls();
  }
  // A new car is recognized as soon as its photo lands, when the studio has not typed a name.
  // Adding a photo keeps the identity but checks that the set still shows one car.
  if (!loaded || !vehicleRecognition || !photo) return;
  if (!replaced) {
    if (photos.length > 1) void detectVehicle({ checkPhotos: true });
  } else if (!vehicleName.value.trim()) {
    void detectVehicle();
  } else if (photos.length > 1) {
    void detectVehicle({ checkPhotos: true });
  }
}

photoInput.addEventListener('change', loadPhotos);
byId('more-photos').addEventListener('change', loadPhotos);
// Show the source sheet as soon as the photos or the final mode change, so the studio can judge
// the layout before paying for a final.
// layoutRequest tracks the latest photo state, so only the newest sheet is kept. renderStarts
// tracks renders: a sheet that finishes after a render began is kept but not shown.
let layoutRequest = 0;
let renderStarts = 0;
async function previewLayout() {
  const request = ++layoutRequest;
  const rendersBefore = renderStarts;
  // The old final no longer matches; the old source sheet stays on screen until the new one is
  // ready, so the card keeps its size while the sheet is redrawn.
  if (resultUrls.has('sheet')) clearRenders(['sheet']);
  renderPanelPlan();
  updateControls();
  const spec = layoutSpec();
  if (!spec) {
    clearRenders(['sources']);
    return;
  }
  try {
    const layout = await createSourceLayout(spec.files);
    if (request !== layoutRequest) return;
    const previous = resultUrls.get('sources');
    if (previous) URL.revokeObjectURL(previous);
    resultUrls.set('sources', URL.createObjectURL(layout));
    byId('result-tools').hidden = false;
    if (rendersBefore === renderStarts && !rendering) showView('sources');
    else showView(currentView);
  } catch (error) {
    if (request === layoutRequest) byId('photo-error').textContent = error.message;
  }
}
for (const input of document.querySelectorAll('input[name=plan]')) input.addEventListener('change', previewLayout);

// Vehicle identity: body style and optional make and model, sent with every render.
// The empty choice is intentional: without one, the model reads the style from the photos.
const stylePlaceholder = new Option('Select body style', '');
bodyStyle.add(stylePlaceholder);
for (const { id, label, hidden } of BODY_STYLES) {
  if (id !== 'auto' && !hidden) bodyStyle.add(new Option(label, id));
}
bodyStyle.value = '';
updateProfileArt();
bodyStyle.addEventListener('change', updateProfileArt);
vehicleName.maxLength = MAX_VEHICLE_NAME;
for (const control of [bodyStyle, vehicleName]) {
  control.addEventListener('change', () => {
    if (control === bodyStyle) bodyTouched = true;
    refreshView();
    updateControls();
  });
}

// Vehicle recognition: Jev reads the preview photo and answers the make, model family and body
// style. A confident answer lands in the editable fields; an ambiguous one becomes buttons, so the
// studio never gets a wrong car filled in for them.
async function detectVehicle({ checkPhotos = false } = {}) {
  if (!photo || detectingVehicle) return;
  const target = photo;
  const bodyTouchedBefore = bodyTouched;
  const button = byId('detect-vehicle');
  const help = byId('vehicle-help');
  const suggestions = byId('vehicle-suggestions');
  const rendersBefore = renderStarts;
  detectingVehicle = true;
  button.textContent = checkPhotos ? 'Checking photos…' : 'Reading the car…';
  suggestions.hidden = true;
  if (!checkPhotos) {
    help.classList.remove('error');
    help.textContent = 'Reading the car with Jev…';
  }
  updateControls();
  try {
    const request = new FormData();
    request.set('photo', target);
    for (const reference of references) request.append('photo', reference);
    if (checkPhotos) request.set('check', 'photos');
    const response = await fetch('/api/identify-vehicle', { method: 'POST', body: request });
    const result = await response.json();
    if (!response.ok) throw new Error(result?.error || 'The car could not be recognized.');
    // A quiet photo check only updates the warning; it never touches the identity fields.
    if (checkPhotos) {
      photosMismatch = Number(result?.sameModel) < SAME_MODEL_MIN && !photosOverride;
      if (photosMismatch) {
        suggestions.hidden = true;
        help.classList.add('error');
        help.textContent = 'Different car models in the photo set. The make and model describe the preview photo; fix the set, or keep the photos if Jev is wrong.';
      } else if (help.classList.contains('error')) {
        help.classList.remove('error');
        help.textContent = '';
      }
      return;
    }
    // The studio can switch photos or start a render while the model reads; a late answer must
    // never land on the new photo or wipe a render that already began.
    if (target !== photo) {
      help.textContent = 'The photo changed. Use Detect from photo to read the new one.';
      return;
    }
    if (renderStarts !== rendersBefore) {
      help.textContent = '';
      return;
    }
    if (typeof result?.vehicle !== 'string' || !result.vehicle) throw new Error('The car could not be recognized.');
    const confidence = Number.isFinite(result.confidence) ? result.confidence : 0;
    // The body style is its own answer, so a replaced photo updates the type even when the model
    // family is ambiguous. A body the studio picked while Jev was reading is left alone.
    if (result.body && !bodyTouchedBefore && !bodyTouched) {
      bodyStyle.value = result.body;
      updateProfileArt();
    }
    showModelOptions(result);
    photosMismatch = Number(result.sameModel) < SAME_MODEL_MIN && !photosOverride;
    const rival = Array.isArray(result.alternatives) && result.alternatives.length ? Number(result.alternatives[0].probability) || 0 : 0;
    const mismatchNote = 'Different car models in the photo set. The make and model describe the preview photo; fix the set, or keep the photos if Jev is wrong.';
    if (confidence < 0.6 || confidence - rival < 0.15) {
      // Close call: offer the candidates instead of filling a guess.
      vehicleDetected = false;
      if (photosMismatch) {
        suggestions.hidden = true;
        help.classList.add('error');
        help.textContent = mismatchNote;
      } else {
        help.classList.remove('error');
        help.textContent = 'Jev is not sure about the model. Pick the closest one:';
        showVehicleSuggestions(result);
      }
    } else {
      vehicleName.value = result.vehicle.slice(0, MAX_VEHICLE_NAME);
      vehicleDetected = true;
      refreshView();
      if (photosMismatch) {
        help.classList.add('error');
        help.textContent = mismatchNote;
      } else {
        help.classList.remove('error');
        const percent = Math.round(confidence * 100);
        help.textContent = `${result.vehicle}${result.model ? '' : ' (make only)'} · ${percent}% confidence. Check the make and model before rendering.`;
      }
    }
  } catch (error) {
    if (checkPhotos) return;
    suggestions.hidden = true;
    help.classList.add('error');
    help.textContent = error instanceof TypeError ? 'Connection lost. Check the studio server and try again.' : error.message;
  } finally {
    detectingVehicle = false;
    button.textContent = 'Detect from photo';
    updateControls();
  }
}

// The detected make's model families become a native suggestion list, so a wrong model is one
// pick away instead of typing the catalog name from memory.
function showModelOptions(result) {
  const list = byId('vehicle-models');
  const options = Array.isArray(result.options) ? result.options : [];
  list.replaceChildren(...options.map((label) => {
    const option = document.createElement('option');
    option.value = `${result.make} ${label}`;
    return option;
  }));
}

// The candidates become one-click buttons, so an ambiguous photo still saves typing.
function showVehicleSuggestions(result) {
  const box = byId('vehicle-suggestions');
  const options = [{ label: result.vehicle, probability: result.confidence }];
  for (const alternative of Array.isArray(result.alternatives) ? result.alternatives : []) {
    if (!alternative || typeof alternative.label !== 'string') continue;
    options.push({
      label: result.model ? `${result.make} ${alternative.label}` : alternative.label,
      probability: alternative.probability
    });
  }
  box.replaceChildren(...options.map(({ label, probability }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button secondary';
    button.textContent = `${label} (${Math.round((Number(probability) || 0) * 100)}%)`;
    button.addEventListener('click', () => {
      vehicleName.value = label.slice(0, MAX_VEHICLE_NAME);
      vehicleDetected = true;
      box.hidden = true;
      const help = byId('vehicle-help');
      help.classList.remove('error');
      help.textContent = `${label} selected. Check the make and model before rendering.`;
      refreshView();
      updateControls();
    });
    return button;
  }));
  box.hidden = false;
}

byId('detect-vehicle').addEventListener('click', () => void detectVehicle());
// The check is a suggestion like the rest of the detection: the studio can overrule it for this set.
byId('keep-photos').addEventListener('click', () => {
  photosOverride = true;
  photosMismatch = false;
  const help = byId('vehicle-help');
  help.classList.remove('error');
  help.textContent = 'Using the photos as they are. Check the make and model before rendering.';
  updateControls();
});
// Typing a name closes the suggestion list; the detected flag stays so a new photo clears it.
vehicleName.addEventListener('input', () => {
  byId('vehicle-suggestions').hidden = true;
});

options.addEventListener('change', () => {
  // Renders stay on screen after a part change; the stamp says when one shows an earlier build.
  refreshView();
  updateControls();
});
for (const button of viewButtons) button.addEventListener('click', () => showView(button.dataset.view));

// The chosen wheel's icon, drawn as a plain PNG, shows the model the spoke pattern to copy, so a
// photographed wheel that merely sounds alike (a stock ten-spoke) is not kept. Theme colors are
// swapped for fixed drawing colors: dark outlines on white.
async function wheelDesignDrawing() {
  const design = build.elements.wheels?.value;
  const icon = design && design !== 'original' && icons[`wheels.${design}`];
  if (!icon) return null;
  const markup = icon.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" ')
    .replace(/currentColor/g, '#1a211f').replace(/var\(--part-metal\)/g, '#b9c1bd').replace(/var\(--card\)/g, '#ffffff')
    .replace(/var\(--[a-z-]+\)/g, '#8a908d');
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 512, 512);
    context.drawImage(image, 0, 0, 512, 512);
    const png = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    return png ? new File([png], 'wheel-design.png', { type: 'image/png' }) : null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

build.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (renderButton.disabled) return;
  const output = event.submitter?.value || 'preview';
  const request = new FormData(build);
  request.set('output', output);
  request.set('body', bodyStyle.value);
  request.set('vehicle', vehicleName.value);
  const signature = buildSignature();
  rendering = output;
  updateControls(output === 'sheet' ? 'Creating your final studio image…' : 'Creating your studio preview…');
  let message;
  try {
    const plan = output === 'sheet' ? viewPlan() : null;
    if (plan?.error) throw new Error(plan.error);
    const spec = output === 'sheet' ? layoutSpec() : null;
    const angles = spec ? selectedAngles() : [];
    const layout = spec ? await createSourceLayout(spec.files) : null;
    if (layout) request.set('layout', layout);
    for (const { kind, angle } of plan?.panels ?? []) request.append('panel', `${kind}:${angle.id}`);
    request.set('photo', await imageForEdit(photo));
    for (const reference of references) {
      request.append(angles.includes(reference) ? 'angle' : 'reference', await imageForEdit(reference));
    }
    // The wheel drawing rides along only while the request stays within the service's image limit.
    if ((layout ? 1 : 0) + 1 + references.length < MAX_EDIT_IMAGES) {
      const drawing = await wheelDesignDrawing();
      if (drawing) request.set('design', drawing);
    }
    // A source sheet still being drawn must not take the screen from this render.
    renderStarts += 1;
    const response = await fetch('/api/render', { method: 'POST', body: request });
    if (!response.ok) {
      const detail = await response.json();
      throw new Error(detail.error || 'The concept could not be rendered.');
    }
    const blob = await response.blob();
    const previous = resultUrls.get(output);
    if (previous) URL.revokeObjectURL(previous);
    resultUrls.set(output, URL.createObjectURL(blob));
    renderBuilds.set(output, signature);
    if (layout) {
      const previousLayout = resultUrls.get('sources');
      if (previousLayout) URL.revokeObjectURL(previousLayout);
      resultUrls.set('sources', URL.createObjectURL(layout));
    }
    byId('result-tools').hidden = false;
    // Show what was just rendered; Compare stays one click away for a preview.
    showView(output);
    message = output === 'sheet' ? 'Studio final ready. Compare the bodywork, lamps and badges with your photos before sharing.' : 'Concept ready. Use Compare to check it against the original, or download the PNG.';
  } catch (error) {
    message = error instanceof TypeError ? 'Connection lost. Check the studio server and try again.' : error.message;
  } finally {
    rendering = null;
    updateControls(message);
  }
});

// The theme toggle works right away, before the status request below resolves.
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

try {
  const response = await fetch('/api/status');
  if (!response.ok) throw new Error();
  const status = await response.json();
  renderingEnabled = status.renderingEnabled;
  vehicleRecognition = status.vehicleRecognition === true;
  acceptsWebp = status.acceptsWebp !== false;
  engineMessage = status.setupMessage;
} catch {
  engineMessage = 'Render engine offline. Restart the studio and refresh.';
}
updateVehicleTools();
updateControls();
