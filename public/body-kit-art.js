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
const rearDeck = shape('M13 27h19q8 0 16 6l6 3h36q6 0 9 4l-4 3H49q-7 0-15-6H13Z');

const fenderTop = 'M11 27q9-7 25-11l47-8 10-3 7 4q-5 13-2 35';
const fenderTip = 'H19l-7-5 6-5Z';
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
  'spoiler.original': rearDeck,
  'spoiler.lip': rearDeck
    + shape('M49 33q23-2 47-8 2-.4 2 1.6l-2 5.4q-17 4-39 5H50Z'),
  'spoiler.ducktail': rearDeck
    + shape('M42 34q33-3 54-22 3-2 4 1l-1 5q-11 9-13 22h-6q-3-3-11-3l-15 2Z'),
  'spoiler.roof': shape('M12 17h35q9 0 16 5l31 19-4 5-33-19q-5-4-10-4H12Z')
    + shape('M29 17q30-2 55-12 3-.6 3 2l-3 6-21 12q-6-6-17-6H29Z'),
  'spoiler.wing': shape('M12 15q38-7 87-5 2 0 1 3l-4 8-78 5q-4 0-6-4l-2-4q-1-2 2-3Z')
    + shape('M34 23h9l-6 17h8v5H23v-5h5Z M76 20h9l-2 20h7v5H68v-5h6Z'),
  'fenders.original': shape(
    fenderTop + 'H79C77 32 69 24 57 24c-10 0-19 6-23 14' + fenderTip
  ),
  'fenders.flares': shape(
    fenderTop + 'H85l-5 4C77 35 69 27 57 27c-10 0-18 6-22 15l-5 1-4-5' + fenderTip
    + 'M30 36q8-17 27-17 21 0 28 23l-2 1q-8-21-26-21-16 0-25 14Z'
  ),
  'fenders.widebody': shape(
    'M8 27q9-7 27-11l48-8 11-3 7 4q-5 13-1 35l-18 6-5-3C74 34 67 28 57 29c-9 1-16 7-22 17H17l-8-6 8-7Z'
    + 'M22 40q12-26 36-26 23-1 34 27l-5 2q-10-24-29-24-21 0-32 21Z'
  ),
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
