const shape = (d) => '<path fill-rule="evenodd" d="' + d + '"/>';
const detail = (d, width = 2) => '<path d="' + d + '" fill="none" stroke="currentColor" stroke-width="' + width + '"/>';

// Each front option uses the same fascia so the lip and splitter are easy to compare.
const bumper = shape(
  'M6 16l1.8-4q.4-.8 1.3-.3l4.4 3.4 18.1 3.8-1.1-5.6q-.2-1.2 1-1.2h4.8q.7 0 1.1.5l5.3 6.8h26.6l5.3-6.8q.4-.5 1.1-.5h4.8q1.2 0 1 1.2l-1.1 5.6 18.1-3.8 4.4-3.4q.9-.5 1.3.3l1.8 4-3 15.7q-1.8 8.9-11 9.8-36 3.5-72 0-9.2-.9-11-9.8Z'
  + 'M33 25h46q1.4 0 1.4 1.5v2.1q0 7.5-7.5 7.5H39.1q-7.5 0-7.5-7.5v-2.1q0-1.5 1.4-1.5Z'
  + 'M16.8 29a4.2 4.2 0 1 0 8.4 0 4.2 4.2 0 1 0-8.4 0Z'
  + 'M86.8 29a4.2 4.2 0 1 0 8.4 0 4.2 4.2 0 1 0-8.4 0Z'
) + detail('M39 28.8h34m-34 3.6h34', 1.6);

const sideSill = 'M8 24l12-4h64l18-4-1 12q-.3 3-4 3H15q-4 0-6-4Z';
const diffuserRamp = 'M9 34l11-13q2-3 7-3h58q5 0 7 3l11 13q2 3-2 3H11q-4 0-2-3Z';
const diffuserChannel = 'M22 33l6-9h56l6 9Z';

// A front fender in a plain side view, front on the left and rear on the right: a solid panel with
// soft contours, a rounded-trapezoid headlight, the bumper corner with its cutouts, a wide wheel arch
// and the small details at the rear end. Every arch is a circle around the same center, so a flare
// band or a widebody lip keeps one thickness all the way round and its lines stay evenly spaced.
// White details use the card color so they read as cut into the panel in either theme.
const white = (d, width = 1.2) => '<path d="' + d + '" fill="none" stroke="var(--card)" stroke-width="' + width + '" stroke-linecap="round" stroke-linejoin="round"/>';
const cutout = (d) => '<path d="' + d + '" fill="var(--card)"/>';
const round = (v) => +v.toFixed(2);
const WHEEL = { x: 68, y: 46, r: 24.5 };
// Where a circle of radius r around the wheel center crosses the horizontal line y.
const footX = (r, y, side) => round(WHEEL.x + side * Math.sqrt(r * r - (y - WHEEL.y) ** 2));
// An arch of radius r from the rear foot (at y) over the top to the front foot, or the reverse.
const archBack = (r, yRear, yFront) => 'A' + r + ' ' + r + ' 0 1 0 ' + footX(r, yFront, -1) + ' ' + yFront;
const archOver = (r, y) => 'M' + footX(r, y, -1) + ' ' + y + 'A' + r + ' ' + r + ' 0 1 1 ' + footX(r, y, 1) + ' ' + y;
// The panel: nose, top line, the notched rear corner, door edge, rear leg, arch, then the bumper.
const BASE = 50;
const REAR_FOOT = 44.4;
const PANEL_TOP = 'M3 24C3 18.6 6 16 11 14.6C30 9.6 62 5.4 106.6 3L108.6 3.4Q110.4 4 110 6C107 16 106 30 106 44.4H' + footX(WHEEL.r, REAR_FOOT, 1);
const STOCK_BUMPER = 'H13C10 50 8.6 48.8 7.6 47.4H5.4C3.6 47.4 3 46 3 44V24Z';
const PANEL = PANEL_TOP + archBack(WHEEL.r, REAR_FOOT, BASE) + STOCK_BUMPER;
const SILL = 'M94.6 46.4H107.4Q108 46.4 108 47V49.4Q108 50 107.4 50H95.2Q94.6 50 94.6 49.4Z';
const HEADLIGHT = white('M6.2 22.8Q5 22.8 5.4 21.6L6.8 18.4Q7.4 17.2 8.8 17.1L19.6 16.2Q21.6 16.1 22.4 17.8Q22.8 18.8 21.8 19.8L19.6 22.2Q19 22.8 18 22.8Z', 1.3);
// The stock bumper: a fog light opening and a lower intake.
const STOCK_CUTOUTS = cutout('M6.4 32.6H14.6Q16 32.6 15.7 34L14.9 38.2Q14.6 39.6 13.2 39.6H6.4Q5.2 39.6 5.2 38.4V33.8Q5.2 32.6 6.4 32.6Z')
  + cutout('M6.6 42.6H17.4Q18.4 42.6 18.2 43.6Q18 44.6 17 44.6H6.6Q5.6 44.6 5.6 43.6Q5.6 42.6 6.6 42.6Z');
// Flares: a band 4.6 thick around the arch, down to the base at both ends, outlined in white, with
// nine round rivets evenly spaced along its middle.
const FLARE_R = WHEEL.r + 4.6;
const FLARE = archOver(FLARE_R, BASE) + 'H' + footX(WHEEL.r, BASE, 1) + archBack(WHEEL.r, BASE, BASE) + 'Z';
const RIVET_R = WHEEL.r + 2.1;
const rivetRow = Array.from({ length: 9 }, (_, i) => {
  const angle = (183 - i * 23.25) * Math.PI / 180;
  return '<circle cx="' + round(WHEEL.x + RIVET_R * Math.cos(angle)) + '" cy="' + round(WHEEL.y - RIVET_R * Math.sin(angle)) + '" r="1.3" fill="var(--card)"/>';
}).join('');
// Widebody: a lip 7 thick down past the base, two evenly spaced white contours, a stronger bumper
// lip, three small front intakes and three rear intakes.
const WIDE_R = WHEEL.r + 7;
const WIDE_BASE = 51;
const WIDE_LIP = archOver(WIDE_R, WIDE_BASE) + 'H' + footX(WHEEL.r, WIDE_BASE, 1) + archBack(WHEEL.r, WIDE_BASE, WIDE_BASE) + 'Z';
const WIDE_BUMPER = 'H13C10 51.6 7.8 51.2 6.6 49.8H4.8C3.4 49.8 3 48.4 3 46.6V24Z';
const WIDE_PANEL = PANEL_TOP + archBack(WHEEL.r, REAR_FOOT, BASE) + WIDE_BUMPER;
const slot = (x, y, w, h) => cutout('M' + (x + h / 2) + ' ' + y + 'H' + (x + w - h / 2) + 'A' + h / 2 + ' ' + h / 2 + ' 0 0 1 ' + (x + w - h / 2) + ' ' + (y + h) + 'H' + (x + h / 2) + 'A' + h / 2 + ' ' + h / 2 + ' 0 0 1 ' + (x + h / 2) + ' ' + y + 'Z');

const hoodPanel = 'M23 10q14 6 33 6t33-6q5 4 6 12l1 12q0 4-4 6L79 48q-2 2-6 1l-17-2-17 2q-4 1-6-1L20 40q-4-2-4-6l1-12q1-8 6-12Z';
const hoodCreases = 'M25 17q0 15 14 26-8-12-11-24Z M87 17q0 15-14 26 8-12 11-24Z';

const pipeBody = 'M-12 0q0-5 4-9l5-4c7-6 21 0 21 10q0 5-4 8l-6 5C1 16-12 11-12 0Z'
  + 'M-7.5 0a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0Z';
const pipeHighlight = 'M2-12q10 0 12 7l-2 1q-3-6-10-7Z M9 5l5-5-1 4-3 3Z';

function exhaust(centers, scale, contour = pipeBody) {
  const pipe = shape(contour);
  return centers.map((x) => '<g transform="translate(' + x + ' 29) scale(' + scale + ')">' + pipe + '</g>').join('');
}

const drawings = {
  'front.original': bumper,
  'front.lip': bumper + shape('M12 40q5 4 12 4.7 32 3.2 64 0 7-.7 12-4.7l-2 5q-3.8 3.2-10 3.8-32 3.2-64 0-6.2-.6-10-3.8Z'),
  'front.splitter': bumper
    + detail('M36 41l-2 6m42-6 2 6', 2.8)
    + shape('M3 47l9-2.5 12 1.5h64l12-1.5 9 2.5v2.5l-9 1.7H12l-9-1.7Z'),
  'skirts.original': shape(sideSill + 'M20 25l68-3.6 4-.4-6 2.8-66 3.4Z'),
  'skirts.skirts': shape(
    'M8 24l12-4h63l19-4-1 14q-.4 6-7 7H18q-6 0-8-5Z'
    + 'M17 28l67-4 12-3-3 4-9 2-66 5Z'
  ),
  'skirts.blades': shape(sideSill)
    + shape('M6 36l13-2h62q13 0 23-5l-1 6q-7 6-21 6H10l-5-2Z'),
  'diffuser.original': shape(diffuserRamp + diffuserChannel),
  'diffuser.street': shape(diffuserRamp + diffuserChannel)
    + shape('M34 26h5l-2 17h-6Z M73 26h5l3 17h-6Z'),
  'diffuser.race': shape(
    'M7 33l14-14q2-2 6-2h58q4 0 6 2l14 14q3 4-2 5H9q-5-1-2-5Z M19 33l8-10h58l8 10Z'
  ) + shape('M27 26h5l-2 20h-6Z M45 26h5l-1 20h-6Z M62 26h5l2 20h-6Z M80 26h5l3 20h-6Z'),
  'fenders.original': shape(PANEL + SILL) + HEADLIGHT + STOCK_CUTOUTS,
  'fenders.flares': shape(PANEL + 'M' + (footX(FLARE_R, BASE, 1) + 1.4) + ' 46.4H107.4Q108 46.4 108 47V49.4Q108 50 107.4 50H' + (footX(FLARE_R, BASE, 1) + 1.4) + 'Z')
    + shape(FLARE)
    + white(archOver(FLARE_R - .9, BASE), 1)
    + rivetRow + HEADLIGHT + STOCK_CUTOUTS,
  'fenders.widebody': shape(WIDE_PANEL) + shape(WIDE_LIP)
    + white(archOver(WHEEL.r + 2.6, BASE), 1.2)
    + white(archOver(WHEEL.r + 5.2, BASE), 1.2)
    + slot(4.6, 31.2, 8.6, 2.2) + slot(4.6, 35, 8.2, 2.2) + slot(4.6, 38.8, 7.8, 2.2)
    + slot(94.4, 12.6, 9.2, 2.6) + slot(95, 18, 8.6, 2.6) + slot(95.6, 23.4, 8, 2.6)
    + HEADLIGHT,
  'hood.original': shape(hoodPanel + hoodCreases),
  'hood.vented': shape(hoodPanel + hoodCreases
    + 'M33 22l15 2 1 4-14-2Z M36 29l13 2 1 4-12-2Z'
    + 'M79 22l-15 2-1 4 14-2Z M76 29l-13 2-1 4 12-2Z'),
  'hood.carbon': shape(hoodPanel + hoodCreases
    + 'M38 24l6-4h5l-6 4Z M51 24l6-4h5l-6 4Z M64 24l6-4h5l-6 4Z'
    + 'M42 31l6-4h5l-6 4Z M55 31l6-4h5l-6 4Z M68 31l6-4h5l-6 4Z'
    + 'M45 38l6-4h5l-6 4Z M58 38l6-4h5l-6 4Z'),
  'exhaust.original': exhaust([52], 1.26),
  'exhaust.dual': exhaust([36, 70], 1),
  'exhaust.quad': exhaust([20, 42, 64, 86], .68),
  'exhaust.titanium': exhaust([36, 70], 1, pipeBody + pipeHighlight),
};

export const bodyKitIcons = Object.fromEntries(Object.entries(drawings).map(([option, art]) => [
  option,
  '<svg viewBox="0 0 112 54" aria-hidden="true" focusable="false" fill="currentColor" stroke-linecap="round">' + art + '</svg>',
]));
