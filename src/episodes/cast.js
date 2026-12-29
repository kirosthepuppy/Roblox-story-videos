// Reusable characters. Any story can cast these by id.
const shade = (hex, k) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');

export const LIBRARY = {
  boy: {name: 'Boy', skin: '#f2c493', shirt: '#e0523f', pants: '#2b3f66', hair: 'spiky', hairColor: '#4b2d1a', wear: ['hoodie'], size: 0.8, seed: 1, voice: 'kid'},
  girl: {name: 'Girl', skin: '#e8b083', shirt: '#a35fe0', pants: '#3c3560', hair: 'pigtails', hairColor: '#2c1b14', wear: ['stripe'], size: 0.8, seed: 2, voice: 'girl'},
  friend: {name: 'Friend', skin: '#9c6b44', shirt: '#f2b632', pants: '#35506b', hair: 'cap', hairColor: '#2f7fd0', wear: ['backpack'], size: 0.8, seed: 3, voice: 'kid'},
  bully: {name: 'Bully', skin: '#eab98c', shirt: '#33363f', pants: '#51555f', hair: 'short', hairColor: '#b5472a', wear: ['stripe'], accent: '#d9483b', size: 0.88, seed: 4, voice: 'kid'},
  mom: {name: 'Mom', skin: '#f0c096', shirt: '#3f9e92', pants: '#38465e', hair: 'long', hairColor: '#5b3420', wear: ['dress'], seed: 5, voice: 'woman'},
  dad: {name: 'Dad', skin: '#e8b083', shirt: '#4a7fb0', pants: '#5a4a3a', hair: 'short', hairColor: '#3a2618', wear: ['tie'], size: 1.05, seed: 6, voice: 'man'},
  teacher: {name: 'Teacher', skin: '#c98d5e', shirt: '#4f9e5b', pants: '#3a3a44', hair: 'bun', hairColor: '#231711', wear: ['glasses'], seed: 7, voice: 'woman'},
  doctor: {name: 'Doctor', skin: '#d9a373', shirt: '#6fc3d6', pants: '#4a5a6a', hair: 'short', hairColor: '#6a6a70', wear: ['coat', 'glasses'], seed: 8, voice: 'man'},
  police: {name: 'Officer', skin: '#eab98c', shirt: '#2f4e86', pants: '#22304f', hair: 'cap', hairColor: '#1d2a4a', wear: ['badge', 'tie'], accent: '#17213d', seed: 9, voice: 'man'},
  mayor: {name: 'Mayor', skin: '#eec39a', shirt: '#4d2a63', pants: '#2b2233', hair: 'tophat', hairColor: '#1f1a26', wear: ['sash', 'moustache'], size: 1.1, seed: 10, voice: 'villain'},
  stranger: {name: 'Stranger', skin: '#6a6f7d', shirt: '#17181d', pants: '#101116', hair: 'tophat', hairColor: '#0d0d11', wear: ['coat'], accent2: '#1f2129', size: 1.12, seed: 11, voice: 'villain'},
  oldman: {name: 'Old Man', skin: '#e6b48c', shirt: '#8a6442', pants: '#4a4038', hair: 'short', hairColor: '#e4e4e4', wear: ['glasses', 'moustache'], size: 0.95, seed: 12, voice: 'villain'},
  granny: {name: 'Grandma', skin: '#ecc09c', shirt: '#c77ba5', pants: '#5a4a5a', hair: 'bun', hairColor: '#e4e4e4', wear: ['dress', 'glasses'], size: 0.92, seed: 13, voice: 'woman'},
};

const HAIRS = ['short', 'long', 'spiky', 'cap', 'bun', 'pigtails'];

// Background citizens. `color` paints them head to toe; without it they look ordinary.
export const citizen = (i, color, size) => color
  ? {skin: color, shirt: shade(color, 0.72), pants: shade(color, 0.5), shoes: shade(color, 0.32), hair: HAIRS[i % 6], hairColor: shade(color, 0.36), size: size ?? (i % 4 === 3 ? 0.8 : 1), seed: i}
  : {skin: ['#f2c493', '#c98d5e', '#8d5a36', '#eab98c'][i % 4], shirt: ['#e0523f', '#3f8fe8', '#f2b632', '#4fb95a', '#a35fe0'][i % 5], pants: ['#2b3f66', '#4a4038', '#33363f'][i % 3], hair: HAIRS[i % 6], hairColor: ['#4b2d1a', '#1d1512', '#b0763a', '#7a2f1c'][(i * 3) % 4], size: size ?? 1, seed: i};
