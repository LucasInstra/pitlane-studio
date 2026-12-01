// Pure helpers for the design bay's photo sheet. No DOM access, so the tests import them too.
import { FOUR_VIEW_PANELS, VIEW_ANGLES } from './catalog.js';

// A file name such as "traseira.jpg" or "rear-left.png" is usually the best first guess.
const ANGLE_HINTS = [
  ['rear34', /tr[aá]s|rear|back/i],
  ['side', /lateral|lado|side|perfil|profile/i],
  ['front34', /frente|front|dianteir/i]
];

export function guessAngle(name) {
  return ANGLE_HINTS.find(([, pattern]) => pattern.test(name))?.[0];
}

// Fill in an angle for every file that has none yet: first from its name, then from a
// preference list, never reusing an angle already taken. `choices` maps file to angle id.
export function assignDefaultAngles(files, choices) {
  const used = new Set(files.map((file) => choices.get(file)).filter(Boolean));
  for (const file of files) {
    if (choices.has(file)) continue;
    const guess = guessAngle(file.name);
    if (guess && !used.has(guess)) {
      choices.set(file, guess);
      used.add(guess);
    }
  }
  files.forEach((file, index) => {
    if (choices.has(file)) return;
    const preference = index === 0 ? ['front34', 'side', 'rear34', 'front', 'rear'] : ['rear34', 'side', 'front', 'rear', 'front34'];
    const angle = preference.find((id) => !used.has(id));
    choices.set(file, angle);
    used.add(angle);
  });
}

// Four views: each photo keeps its assigned angle and the first unused angles fill the
// remaining panels, so no angle appears twice. Panels follow the catalog's angle order.
// Returns null when the plan does not apply (one photo, or every panel photographed).
export function buildViewPlan(files, choices) {
  if (files.length < 2 || files.length >= FOUR_VIEW_PANELS.length) return null;
  assignDefaultAngles(files, choices);
  const used = files.map((file) => choices.get(file));
  if (new Set(used).size !== used.length) return { error: 'Give each photo a different angle.' };
  const angleById = (id) => VIEW_ANGLES.find((angle) => angle.id === id);
  // With both three-quarter views photographed, the straight front and rear complete the car
  // better than a side view; otherwise missing angles follow the catalog order.
  const bothThreeQuarters = used.includes('front34') && used.includes('rear34');
  const fillOrder = bothThreeQuarters ? ['front', 'rear', 'side'].map(angleById) : VIEW_ANGLES;
  const generated = fillOrder.filter(({ id }) => !used.includes(id)).slice(0, FOUR_VIEW_PANELS.length - files.length);
  const panels = [
    ...files.map((file, index) => ({ kind: 'photo', angle: angleById(used[index]), file })),
    ...generated.map((angle) => ({ kind: 'generate', angle, file: null }))
  ].sort((a, b) => VIEW_ANGLES.indexOf(a.angle) - VIEW_ANGLES.indexOf(b.angle));
  return { panels };
}

// Sheet panels are 16:9 tiles centered on the frame: two side by side, three or four in a 2×2
// grid. A panel much taller than the photo would leave empty space the model tends to fill by
// enlarging the car.
export function layoutCells(count, width, height, gap) {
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
