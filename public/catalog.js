// Both the garage menu and the image-edit prompt use these choices.
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export const MAX_REFERENCE_PHOTOS = 2;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const categories = [
  {
    id: 'paint', label: 'Body color',
    options: [
      { id: 'original', label: 'Original' },
      { id: 'red', label: 'Rosso', hex: '#c93735', edit: 'Repaint the body panels in deep racing red (#c93735).' },
      { id: 'orange', label: 'Papaya', hex: '#f07930', edit: 'Repaint the body panels in papaya orange (#f07930).' },
      { id: 'green', label: 'Alpine', hex: '#366854', edit: 'Repaint the body panels in alpine green (#366854).' },
      { id: 'blue', label: 'Cobalt', hex: '#366ac6', edit: 'Repaint the body panels in cobalt blue (#366ac6).' },
      { id: 'silver', label: 'Silver', hex: '#bdc4cb', edit: 'Repaint the body panels in light silver (#bdc4cb).' },
      { id: 'black', label: 'Carbon', hex: '#303238', edit: 'Repaint the body panels in charcoal black (#303238).' }
    ]
  },
  {
    id: 'finish', label: 'Paint finish',
    options: [
      { id: 'original', label: 'Original' },
      { id: 'gloss', label: 'Gloss', edit: 'Give the paint a high-gloss clear coat.' },
      { id: 'satin', label: 'Satin', edit: 'Give the paint a soft satin finish.' },
      { id: 'matte', label: 'Matte', edit: 'Give the paint a non-reflective matte finish.' }
    ]
  },
  {
    id: 'wheels', label: 'Wheel design',
    options: [
      { id: 'original', label: 'Original' },
      { id: 'five-spoke', label: 'Five-spoke', edit: 'Fit matching forged silver five-spoke alloy wheels.' },
      { id: 'mesh', label: 'Mesh', edit: 'Fit matching silver cross-laced mesh alloy wheels.' },
      { id: 'turbofan', label: 'Turbofan', edit: 'Fit matching silver rally turbofan wheels with radial cooling slots.' }
    ]
  },
  {
    id: 'stance', label: 'Ride height',
    options: [
      { id: 'original', label: 'Original' },
      { id: 'street', label: 'Street −20 mm', edit: 'Show a modest street drop, about 20 mm below the photographed ride height.' },
      { id: 'track', label: 'Track −35 mm', edit: 'Show a lower track stance, about 35 mm below the photographed ride height.' }
    ]
  }
];
