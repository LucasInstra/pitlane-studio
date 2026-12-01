import { BODY_STYLES, categories, groups, FINAL_FRAME, FOUR_VIEW_PANELS, MAX_VEHICLE_NAME, VIEW_ANGLES, MAX_PHOTO_BYTES, MAX_REFERENCE_PHOTOS, PHOTO_TYPES } from './catalog.js';

const byId = (id) => document.getElementById(id);
const options = byId('options');
const photoInput = byId('photo');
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

// Build-sheet card art. Wheels and the side-view coupe draw in currentColor, so they follow
// the theme; the finish spheres, glass and titanium tips use fixed tones so they read the same
// on any card.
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

// Wheels: tyre, rim lip, then the face.
const wheel = (face) => svg(`<circle cx="16" cy="16" r="13.6" stroke-width="3.2"/><circle cx="16" cy="16" r="10.9" stroke-width=".9"/>${face}`);
const hub = (r = 3.2) => masked('<circle cx="16" cy="16" r="1.1" fill="#000"/>', `<circle cx="16" cy="16" r="${r}" fill="currentColor" stroke="none"/>`);

// Side-view coupe shared by ride height, livery and aero. The wheels stay on the ground line;
// a drop moves the body into the arches, and a fixed hairline ring keeps a tucked tyre readable.
// Orange always marks the part that changes.
const ACCENT_FILL = 'style="fill: var(--orange)"';
const ACCENT_STROKE = 'style="stroke: var(--orange)"';
const GROUND = 26;
const TYRE = 4.4;
const AXLE_Y = GROUND - TYRE;
const AXLES = [15, 45];
const bodyPath = (drop = 0) => {
  const y = (v) => (v + drop).toFixed(2);
  return `M4.6 ${y(20.6)}C3.9 ${y(20.6)} 3.4 ${y(20.1)} 3.4 ${y(19.4)}V${y(15.6)}C3.4 ${y(14.7)} 4 ${y(14.1)} 4.9 ${y(14)}L11.8 ${y(13.4)}`
    + `C16.4 ${y(10.6)} 21 ${y(8.2)} 27 ${y(8)}C31 ${y(7.9)} 33.6 ${y(9.2)} 37.2 ${y(12)}L52.8 ${y(13.6)}C55.4 ${y(13.9)} 56.8 ${y(15)} 57 ${y(17)}`
    + `L57.2 ${y(19.4)}C57.2 ${y(20.1)} 56.7 ${y(20.6)} 56 ${y(20.6)}Z`;
};
const coupe = ({ drop = 0, steps = null, paint = '', parts = '' } = {}) => {
  const y = (v) => (v + drop).toFixed(2);
  const windows = `<path d="M17.6 ${y(12.6)}C20.4 ${y(10.8)} 23 ${y(9.7)} 26.4 ${y(9.5)}L26.8 ${y(12.6)}Z"/>`
    + `<path d="M28.6 ${y(9.5)}C31 ${y(9.6)} 32.8 ${y(10.6)} 34.8 ${y(12.3)}L34.9 ${y(12.6)}H28.8Z"/>`;
  const arches = AXLES.map((x) => `<circle cx="${x}" cy="${y(AXLE_Y)}" r="6.6"/><circle cx="${x}" cy="${AXLE_Y}" r="${TYRE + .9}"/>`).join('');
  const wheels = masked(AXLES.map((x) => `<circle cx="${x}" cy="${AXLE_Y}" r="1.7" fill="#000"/>`).join(''),
    AXLES.map((x) => `<circle cx="${x}" cy="${AXLE_Y}" r="${TYRE}" fill="currentColor"/>`).join(''));
  let accent = '';
  if (paint) {
    const clip = uid('body');
    accent = `<clipPath id="${clip}"><path d="${bodyPath(drop)}"/></clipPath><g clip-path="url(#${clip})">${paint}</g>`;
  }
  // Ride height only: a dashed stock roof line and one chevron per step down (or up, when negative).
  const reference = steps === null ? '' : '<path d="M2 8h56" stroke-width=".8" stroke-dasharray="1.6 1.8" opacity=".6"/>';
  const chevrons = Array.from({ length: Math.abs(steps ?? 0) }, (_, i) => `<path d="M6.2 ${(9.6 + i * 2.4).toFixed(1)}${steps < 0 ? 'm0 1.8l1.9-1.8 1.9 1.8' : 'l1.9 1.8 1.9-1.8'}" ${ACCENT_STROKE} stroke-width="1.4"/>`).join('');
  return svg(`<path d="M2 ${GROUND}h56" stroke-width="1" opacity=".5"/>${reference}`
    + `<g stroke="none">${masked(`<g fill="#000">${windows}${arches}</g>`, `<path d="${bodyPath(drop)}" fill="currentColor"/>${accent}`)}${wheels}${parts}</g>${chevrons}`, '0 0 60 28');
};

// Exhaust: the tips seen from behind, under the bumper edge.
const exhaust = (tips) => svg('<path d="M1 8.5C6 10.4 26 10.4 31 8.5" stroke-width="1.2" opacity=".5"/>' + tips);
const tip = (x, r, ring = 'stroke="currentColor"') => masked(`<circle cx="${x}" cy="18" r="${(r * .62).toFixed(2)}" fill="#000"/>`,
  `<circle cx="${x}" cy="18" r="${r}" fill="currentColor" stroke="none" opacity=".18"/><circle cx="${x}" cy="18" r="${(r - 1).toFixed(2)}" stroke-width="2" ${ring}/>`);
const heatTips = () => {
  const heat = uid('heat');
  return `<defs><linearGradient id="${heat}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f7fe0"/><stop offset=".55" stop-color="#9a6fc0"/><stop offset="1" stop-color="#e0a23a"/></linearGradient></defs>`
    + [9, 23].map((x) => tip(x, 6, `stroke="url(#${heat})"`)).join('');
};

// Tint: a side greenhouse with fixed glass tones, so a darker tint reads darker in either theme.
const GREENHOUSE = 'M4 23L8.6 12.4C9.8 10 11.6 9 14.6 9H20.4C23.6 9 25.4 10.4 27 13L29.4 23Z';
const glass = (tint, dashed = false) => svg(`<path d="${GREENHOUSE}" fill="#a9bfc6" stroke="none"/>`
  + (tint ? `<path d="${GREENHOUSE}" fill="#111514" fill-opacity="${tint}" stroke="none"/>` : '')
  + '<path d="M8.5 20.5L14 12.5M11.8 20.5L15.4 15.2" stroke="#fff" stroke-width="1.1" opacity=".55"/>'
  + `<path d="${GREENHOUSE}" stroke-width="1.4"${dashed ? ' stroke-dasharray="2.2 2"' : ''}/><path d="M17.4 9.4V22.6" stroke-width="1.8"/>`);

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

// Camber and fitment: the car from the front, tyres pivoting on their contact patch.
const FRONT_BODY = 'M3 21V15.5C3 13.6 4.4 12.5 6.4 12.1L9 8.5C9.8 7.4 10.8 7 12 7H20C21.2 7 22.2 7.4 23 8.5L25.6 12.1C27.6 12.5 29 13.6 29 15.5V21Z';
const frontView = ({ camber = 0, offset = 0, edges = false, plumb = false } = {}) => {
  const tyres = [[6.6 - offset, camber], [25.4 + offset, -camber]];
  const shape = (fill, stroke = '') => tyres.map(([x, angle]) => `<rect x="${(x - 2.2).toFixed(2)}" y="17.4" width="4.4" height="9.6" rx="1.4" fill="${fill}" ${stroke} transform="rotate(${angle} ${x} 27)"/>`).join('');
  return svg('<path d="M1 27.5h30" stroke-width="1" opacity=".5"/>'
    + `<g stroke="none">${masked('<path d="M10.4 11.6L12.2 9H19.8L21.6 11.6Z" fill="#000"/>' + shape('#000', 'stroke="#000" stroke-width="2.4"'), `<path d="${FRONT_BODY}" fill="currentColor"/>`)}${shape('currentColor')}</g>`
    + (edges ? `<path d="M3 12.5V27M29 12.5V27" ${ACCENT_STROKE} stroke-width="1" stroke-dasharray="1.4 1.2"/>` : '')
    + (plumb ? tyres.map(([x]) => `<path d="M${x} 27V15" ${ACCENT_STROKE} stroke-width="1" stroke-dasharray="1.4 1.2"/>`).join('') : ''));
};

const icons = {
  'finish.original': svg('<circle cx="16" cy="16" r="12" stroke-width="1.5" stroke-dasharray="2.6 2.6"/>'),
  'finish.gloss': sphere('full', '<rect x="7.6" y="7.4" width="8.6" height="4.2" rx="2.1" fill="#fff" stroke="none" transform="rotate(-32 11.9 9.5)"/>'
    + '<circle cx="18.6" cy="8.2" r="1.1" fill="#fff" stroke="none"/><path d="M24.6 18.4a9 9 0 0 1-6.8 7" stroke="#fff" stroke-width="1.2" opacity=".55"/>'),
  'finish.satin': sphere('full', softGlow()),
  'finish.matte': sphere('flat'),
  'livery.original': coupe(),
  'livery.stripes': coupe({ paint: masked(`<path d="${bodyPath()}" transform="translate(0 1.8)" fill="#000"/>`, `<path d="${bodyPath()}" ${ACCENT_FILL}/>`) }),
  'livery.side': coupe({ paint: `<rect x="0" y="16.2" width="60" height="1.5" ${ACCENT_FILL}/>` }),
  'livery.roof': coupe({ paint: `<rect x="11" y="0" width="27.4" height="12.6" ${ACCENT_FILL}/>` }),
  'tint.original': glass(0, true),
  'tint.light': glass(.45),
  'tint.dark': glass(.82),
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
  'front.original': coupe(),
  'front.lip': coupe({ parts: `<path d="M50.6 20.3H57.6L57.9 21.5H51.3Z" ${ACCENT_FILL}/>` }),
  'front.splitter': coupe({ parts: `<path d="M50.2 20.3H59.5L59.7 21.9H50.8Z" ${ACCENT_FILL}/><path d="M54.6 17.9L58 16.6 57.6 18.2Z" ${ACCENT_FILL}/>` }),
  'skirts.original': coupe(),
  'skirts.skirts': coupe({ parts: `<path d="M22 20.2H38L37.6 22H22.4Z" ${ACCENT_FILL}/>` }),
  'skirts.blades': coupe({ parts: `<path d="M21.6 21.7H38.4L38.2 22.5H21.8Z" ${ACCENT_FILL}/><path d="M22.2 20.6V21.8M37.8 20.6V21.8" ${ACCENT_STROKE} stroke-width=".8"/>` }),
  'diffuser.original': coupe(),
  'diffuser.street': coupe({ parts: `<path d="M3.6 20.3H10.6L9.8 21.9H4.4Z" ${ACCENT_FILL}/>` }),
  'diffuser.race': coupe({ parts: `<path d="M2.2 20.3H11L9.4 23.6H2.2Z" ${ACCENT_FILL}/>` }),
  'spoiler.original': coupe(),
  'spoiler.lip': coupe({ parts: `<path d="M3.6 14.6L2.4 12.5 7.6 13.5Z" ${ACCENT_FILL}/>` }),
  'spoiler.ducktail': coupe({ parts: `<path d="M3.5 14.8L1.9 10.8C5.2 11.1 8.4 12 11 13.4Z" ${ACCENT_FILL}/>` }),
  'spoiler.roof': coupe({ parts: `<path d="M21.8 8.4L16.4 8.6 16.8 9.9 21.2 9.4Z" ${ACCENT_FILL}/>` }),
  'spoiler.wing': coupe({ parts: `<path d="M1.6 8.6H13L12.4 10.4H2.2Z" ${ACCENT_FILL}/><path d="M5.4 10.2L6 13.9M9.6 10.2L9.8 13.6" ${ACCENT_STROKE} stroke-width="1.1"/>` }),
  'fenders.original': coupe(),
  'fenders.flares': coupe({ parts: AXLES.map((x) => `<path d="M${x - 7.3} 21A7.3 7.3 0 0 1 ${x + 7.3} 21" ${ACCENT_STROKE} stroke-width="1.5"/>`).join('') }),
  'fenders.widebody': coupe({ parts: AXLES.map((x) => `<path d="M${x - 7.8} 22.2V21A7.8 7.8 0 0 1 ${x + 7.8} 21V22.2" ${ACCENT_STROKE} stroke-width="2.6"/>`).join('') }),
  'hood.original': coupe(),
  'hood.vented': coupe({ paint: `<rect x="41" y="12.9" width="2.6" height="1.1" ${ACCENT_FILL}/><rect x="45" y="13.3" width="2.6" height="1.1" ${ACCENT_FILL}/>` }),
  'hood.carbon': coupe({ paint: `<rect x="37.3" y="0" width="22" height="14.9" ${ACCENT_FILL}/>` }),
  'exhaust.original': exhaust([9, 23].map((x) => `<circle cx="${x}" cy="18" r="5" stroke-width="1.4" stroke-dasharray="2 2"/>`).join('')),
  'exhaust.dual': exhaust([9, 23].map((x) => tip(x, 6)).join('')),
  'exhaust.quad': exhaust([5, 11.4, 20.6, 27].map((x) => tip(x, 3.6)).join('')),
  'exhaust.titanium': exhaust(heatTips()),
  'stance.original': coupe({ steps: 0 }),
  'stance.lifted': coupe({ drop: -2.4, steps: -1 }),
  'stance.street': coupe({ drop: 2, steps: 1 }),
  'stance.track': coupe({ drop: 3.6, steps: 2 }),
  'stance.slammed': coupe({ drop: 4.8, steps: 3 }),
  'camber.original': frontView(),
  'camber.mild': frontView({ camber: 6, plumb: true }),
  'camber.aggressive': frontView({ camber: 14, plumb: true }),
  'fitment.original': frontView({ edges: true }),
  'fitment.flush': frontView({ offset: 1.4, edges: true }),
  'fitment.wide': frontView({ offset: 2.9, edges: true })
};
const WIDE_ICONS = new Set(['livery', 'front', 'skirts', 'diffuser', 'spoiler', 'fenders', 'hood', 'stance']);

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
  choices.className = `choices${WIDE_ICONS.has(category.id) ? ' wide' : ''}`;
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
    const icon = icons[`${category.id}.${option.id}`];
    if (icon) art.innerHTML = icon;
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

function fittedParts() {
  return categories.map((category) => {
    const value = build.elements[category.id].value;
    return { category, option: category.options.find(({ id }) => id === value) };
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
  const changes = options.querySelectorAll('input:checked:not([value="original"])').length;
  byId('mod-count').textContent = `${changes} ${changes === 1 ? 'mod' : 'mods'}`;
  updateMenu();
  const busy = Boolean(rendering) || loadingPhoto;
  // Lock the parts during a render but keep the tabs browsable.
  for (const input of options.querySelectorAll('input')) input.disabled = Boolean(rendering);
  photoInput.disabled = byId('more-photos').disabled = busy;
  byId('final-views').disabled = busy;
  byId('body-style').disabled = byId('vehicle-name').disabled = Boolean(rendering);
  renderButton.disabled = busy || !renderingEnabled || !photo || !changes;
  const plan = viewPlan();
  sheetButton.disabled = renderButton.disabled || Boolean(plan?.error);
  byId('render-label').textContent = rendering === 'preview' ? 'Rendering preview…' : 'Render preview';
  byId('sheet-label').textContent = rendering === 'sheet' ? 'Rendering final…' : 'Render final';
  const views = 1 + selectedAngles().length;
  const generated = plan?.panels?.filter(({ kind }) => kind === 'generate').length ?? 0;
  byId('layout-help').textContent = plan?.error ? `Final: ${plan.error}`
    : generated ? `16:9 final: 2×2 sheet with ${views} photographed and ${generated} generated ${generated === 1 ? 'view' : 'views'}, in one image edit.`
      : views === 1 ? '16:9 final from this photo, in its own framing. Load more photos of the car to show more angles.'
        : `16:9 final: your ${views} photos in one sheet, using one image edit.`;
  if (!message) {
    if (!renderingEnabled) message = engineMessage;
    else if (!photo) message = 'Load a client car photo to start.';
    else if (!changes) message = 'Select at least one change to render.';
    else {
      message = `Rendering sends ${references.length ? 'these photos' : 'this photo'} and the build sheet to ${provider}.`;
      // The model is told never to invent an unseen angle, so rear parts need a photo of the rear.
      const rear = fittedParts().filter(({ category }) => category.rearOnly).map(({ category }) => category.label.toLowerCase());
      const rearPanel = plan?.panels?.some(({ angle }) => angle.id.startsWith('rear'));
      if (rear.length && !rearPanel) message += ` ${rear.join(' and ')} only show if a photo shows the rear of the car.`.replace(/^ ./, (c) => c.toUpperCase());
    }
  }
  byId('render-help').textContent = message;
}

function showView(view) {
  // Compare lays the original photo over the preview, split by a draggable handle.
  const comparing = view === 'compare' && resultUrls.has('preview');
  const result = resultUrls.get(comparing ? 'preview' : view);
  vehicle.src = result || sourceUrl;
  byId('before').hidden = !comparing;
  byId('compare').hidden = !comparing;
  byId('view-stamp').hidden = comparing;
  if (comparing) byId('before').src = sourceUrl;
  else byId('before').removeAttribute('src');
  byId('download').hidden = view === 'sources';
  if (comparing) {
    vehicle.alt = 'Studio preview of the customized client car, compared with the original photo';
    byId('download').href = result;
    byId('download').download = 'pitlane-concept.png';
  } else if (view === 'sources') {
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
    button.hidden = target !== 'original' && !resultUrls.has(target === 'compare' ? 'preview' : target);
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
    vehicle.src = '/coupe.svg';
    vehicle.alt = 'Studio line drawing of a sports coupe';
    byId('view-stamp').textContent = 'Studio drawing';
  }
  byId('photo-name').textContent = photos.length > 1 ? `${photos.length} client photos` : photo?.name ?? 'Client car photos';
  byId('photo-detail').textContent = photo
    ? `${photos.length > 1 ? `Preview photo: ${photo.name} · ` : ''}${photoSizes.get(photo)}`
    : 'JPG, PNG or WebP · up to 8 MB each · up to 4 photos. Whole car in frame, wheels visible.';
  byId('load-label').textContent = photos.length ? 'Replace photos' : 'Load photos';
  byId('add-photos').hidden = !photos.length || photos.length >= 1 + MAX_REFERENCE_PHOTOS;
}

// Every photo is part of the final. With more than one, the studio picks the preview photo,
// and for Four views the camera angle of each.
function selectedAngles() {
  return photos.length > 1 ? references : [];
}

// One row per photo: thumbnail, name, preview choice, camera angle (Four views) and remove.
function updateReferenceList() {
  byId('vehicle-tools').hidden = !photo;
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

// Four views: each photographed panel keeps the angle the studio assigns, and the model fills
// the remaining panels with the first unused angles, so no angle can appear twice.
const angleChoice = new Map();
const planMode = () => document.querySelector('input[name=plan]:checked')?.value || 'photos';
const angleById = (id) => VIEW_ANGLES.find((angle) => angle.id === id);
const fourViewsAvailable = () => photos.length > 1 && photos.length < FOUR_VIEW_PANELS.length;

// A file name such as "traseira.jpg" or "rear-left.png" is usually the best first guess.
const ANGLE_HINTS = [
  ['rear34', /tras|rear|back|tr[aá]s/i],
  ['side', /lateral|lado|side|perfil|profile/i],
  ['front34', /frente|front|dianteir/i]
];
function guessAngle(file) {
  return ANGLE_HINTS.find(([, pattern]) => pattern.test(file.name))?.[0];
}

function assignDefaultAngles(files) {
  const used = new Set(files.map((file) => angleChoice.get(file)).filter(Boolean));
  for (const file of files) {
    if (angleChoice.has(file)) continue;
    const guess = guessAngle(file);
    if (guess && !used.has(guess)) {
      angleChoice.set(file, guess);
      used.add(guess);
    }
  }
  files.forEach((file, index) => {
    if (angleChoice.has(file)) return;
    const preference = index === 0 ? ['front34', 'side', 'rear34', 'front', 'rear'] : ['rear34', 'side', 'front', 'rear', 'front34'];
    const angle = preference.find((id) => !used.has(id));
    angleChoice.set(file, angle);
    used.add(angle);
  });
}

function viewPlan() {
  if (planMode() !== 'four' || !fourViewsAvailable()) return null;
  const files = [photo, ...references];
  assignDefaultAngles(files);
  const used = files.map((file) => angleChoice.get(file));
  if (new Set(used).size !== used.length) return { error: 'Give each photo a different angle.' };
  const order = (angle) => VIEW_ANGLES.indexOf(angle);
  const generated = VIEW_ANGLES.filter(({ id }) => !used.includes(id)).slice(0, FOUR_VIEW_PANELS.length - files.length);
  const panels = [
    ...files.map((file, index) => ({ kind: 'photo', angle: angleById(used[index]), file })),
    ...generated.map((angle) => ({ kind: 'generate', angle, file: null }))
  ].sort((a, b) => order(a.angle) - order(b.angle));
  return { panels };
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

// Sheet panels are 16:9 tiles centered on the 16:9 frame: two photos sit side by side, three or
// four fill a 2×2 grid. A panel much taller than the photo would leave empty space the model
// tends to fill by enlarging the car.
function layoutCells(count, width, height, gap) {
  const cols = count === 1 ? 1 : 2;
  const rows = Math.ceil(count / cols);
  let cellWidth = (width - gap * (cols - 1)) / cols;
  let cellHeight = cellWidth * 9 / 16;
  if (rows * cellHeight + gap * (rows - 1) > height) {
    cellHeight = (height - gap * (rows - 1)) / rows;
    cellWidth = cellHeight * 16 / 9;
  }
  const top = (height - (rows * cellHeight + gap * (rows - 1))) / 2;
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, count - row * cols);
    const left = (width - (inRow * cellWidth + gap * (inRow - 1))) / 2;
    return { x: left + (i % cols) * (cellWidth + gap), y: top + row * (cellHeight + gap), w: cellWidth, h: cellHeight };
  });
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
  byId('photo-error').textContent = '';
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
  if (!photos.length) clearRenders();
  photosChanged();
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
    // Load photos replaces the set; Add photo appends to it. Either way the car has at most four.
    const adding = input === byId('more-photos');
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
    }
    files.forEach((file, index) => {
      photoUrls.set(file, URL.createObjectURL(file));
      photoSizes.set(file, sizes[index]);
    });
    photosChanged();
  } catch (error) {
    byId('photo-error').textContent = error.name === 'InvalidStateError' ? 'This photo could not be opened.' : error.message;
  } finally {
    loadingPhoto = false;
    updateControls();
  }
}

photoInput.addEventListener('change', loadPhotos);
byId('more-photos').addEventListener('change', loadPhotos);
// Show the source sheet as soon as the photos or the final mode change, so the studio can judge
// the layout before paying for a final.
let layoutRequest = 0;
async function previewLayout() {
  const request = ++layoutRequest;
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
    showView('sources');
  } catch (error) {
    if (request === layoutRequest) byId('photo-error').textContent = error.message;
  }
}
for (const input of document.querySelectorAll('input[name=plan]')) input.addEventListener('change', previewLayout);

// Vehicle identity: body style and optional make and model, sent with every render.
const bodyStyle = byId('body-style');
const vehicleName = byId('vehicle-name');
for (const style of BODY_STYLES) bodyStyle.add(new Option(style.label, style.id));
vehicleName.maxLength = MAX_VEHICLE_NAME;
for (const control of [bodyStyle, vehicleName]) {
  control.addEventListener('change', () => {
    clearRenders(['preview', 'sheet']);
    updateControls();
  });
}

options.addEventListener('change', () => {
  // The source sheet does not depend on the parts, so it stays available.
  clearRenders(['preview', 'sheet']);
  updateControls();
});
for (const button of viewButtons) button.addEventListener('click', () => showView(button.dataset.view));

build.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (renderButton.disabled) return;
  const output = event.submitter?.value || 'preview';
  const request = new FormData(build);
  request.set('output', output);
  request.set('body', bodyStyle.value);
  request.set('vehicle', vehicleName.value);
  rendering = output;
  updateControls(output === 'sheet' ? 'Creating your final studio image…' : 'Creating your studio preview…');
  let message;
  try {
    const plan = output === 'sheet' ? viewPlan() : null;
    if (plan?.error) throw new Error(plan.error);
    const spec = output === 'sheet' ? layoutSpec() : null;
    const angles = spec ? selectedAngles() : [];
    const layout = spec ? await createSourceLayout(spec.files, spec.mode) : null;
    if (layout) request.set('layout', layout);
    for (const { kind, angle } of plan?.panels ?? []) request.append('panel', `${kind}:${angle.id}`);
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
