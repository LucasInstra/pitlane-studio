// Both the garage menu and the image-edit prompt use these choices.
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
export const MAX_REFERENCE_PHOTOS = 3;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const FINAL_FRAME = { width: 1920, height: 1080, background: '#e6e6e6' };

export const categories = [
  {
    id: 'paint', label: 'Body color',
    options: [
      { id: 'original', label: 'Original' },
      { id: 'red', label: 'Rosso', hex: '#c93735' },
      { id: 'orange', label: 'Papaya', hex: '#f07930' },
      { id: 'green', label: 'Alpine', hex: '#366854' },
      { id: 'blue', label: 'Cobalt', hex: '#366ac6' },
      { id: 'silver', label: 'Silver', hex: '#bdc4cb' },
      { id: 'black', label: 'Carbon', hex: '#303238' }
    ]
  },
  {
    id: 'finish', label: 'Paint finish',
    options: [
      { id: 'original', label: 'Original' },
      { id: 'gloss', label: 'Gloss' },
      { id: 'satin', label: 'Satin' },
      { id: 'matte', label: 'Matte' }
    ]
  },
  {
    id: 'wheels', label: 'Wheel design',
    options: [
      { id: 'original', label: 'Original' },
      { id: 'five-spoke', label: 'Five-spoke' },
      { id: 'mesh', label: 'Mesh' },
      { id: 'turbofan', label: 'Turbofan' }
    ]
  },
  {
    id: 'stance', label: 'Ride height',
    options: [
      { id: 'original', label: 'Original' },
      { id: 'street', label: 'Street −20 mm' },
      { id: 'track', label: 'Track −35 mm' }
    ]
  }
];
