/** An invented range. The pictures are emoji on colored panels, so the example carries no photos. */
export interface Product {
  id: number;
  name: string;
  price: number;
  picture: string;
  color: string;
  /** The picture's shape, width over height. Different ones give the waterfall its uneven columns. */
  ratio: number;
}

const RANGE: readonly [name: string, price: number, picture: string][] = [
  ['Canvas backpack', 49, '🎒'],
  ['Trail boots', 119, '🥾'],
  ['Two-person tent', 189, '⛺'],
  ['Camp lantern', 29, '🏮'],
  ['Compass', 24, '🧭'],
  ['Wool socks', 14, '🧦'],
  ['Sun hat', 22, '👒'],
  ['Kayak', 540, '🛶'],
  ['Travel mug', 18, '☕'],
  ['Rain umbrella', 26, '☔'],
  ['Sunglasses', 65, '🕶️'],
  ['Road bike', 890, '🚲'],
  ['Warm gloves', 32, '🧤'],
  ['Winter scarf', 28, '🧣'],
  ['Head torch', 38, '🔦'],
  ['Film camera', 240, '📷'],
  ['Skateboard', 75, '🛹'],
  ['Rain coat', 99, '🧥'],
  ['Water bottle', 19, '🍶'],
  ['Guitar', 210, '🎸'],
  ['Skis', 330, '🎿'],
  ['Picnic basket', 45, '🧺'],
  ['Swim goggles', 17, '🥽'],
  ['Fishing rod', 58, '🎣'],
];
const COLORS = ['#c8553d', '#588b8b', '#b8722c', '#5d576b', '#3d5a80', '#4f8a6b', '#a8506a', '#6b5ca5'];
const RATIOS = [1.2, 0.8, 1, 0.7, 1.35, 0.9, 1.1, 0.75];

export const PRODUCTS: readonly Product[] = RANGE.map(([name, price, picture], id) => ({
  id,
  name,
  price,
  picture,
  color: COLORS[(id * 3) % COLORS.length]!,
  ratio: RATIOS[id % RATIOS.length]!,
}));
