/** Invented instruments and prices, so the list has something to show and to change. */
export interface Quote {
  id: number;
  symbol: string;
  name: string;
  price: number;
  /** Percent since the start of the day. */
  change: number;
  /** Which way the last update went, for the color of the price. */
  move: 'up' | 'down' | '';
}

const FIRST = ['Amber', 'Birch', 'Cobalt', 'Delta', 'Ember', 'Falcon', 'Garnet', 'Harbor', 'Indigo', 'Juniper', 'Kestrel', 'Lumen', 'Maple', 'Nimbus', 'Onyx', 'Pioneer', 'Quartz', 'Raven', 'Summit', 'Tidal'];
const SECOND = ['Airways', 'Bank', 'Biotech', 'Chemicals', 'Cloud', 'Energy', 'Foods', 'Freight', 'Health', 'Insurance', 'Labs', 'Logistics', 'Media', 'Metals', 'Motors', 'Networks', 'Pharma', 'Power', 'Retail', 'Robotics', 'Semis', 'Software', 'Steel', 'Water', 'Works'];
const COUNTRY = ['AT', 'AU', 'BE', 'CA', 'CH', 'DE', 'DK', 'ES', 'FI', 'FR', 'GB', 'IE', 'IT', 'JP', 'NL', 'NO', 'NZ', 'PL', 'SE', 'US'];

export function openMarket(count: number): Quote[] {
  return Array.from({ length: count }, (_, id) => {
    const first = FIRST[id % FIRST.length]!;
    const second = SECOND[Math.floor(id / FIRST.length) % SECOND.length]!;
    const country = COUNTRY[Math.floor(id / (FIRST.length * SECOND.length)) % COUNTRY.length]!;
    return {
      id,
      symbol: `${first.slice(0, 2)}${second.slice(0, 2)}.${country}`.toUpperCase(),
      name: `${first} ${second}`,
      price: 5 + Math.random() * 400,
      change: (Math.random() - 0.5) * 6,
      move: '',
    };
  });
}

/** The next moment: `share` of the instruments trade, and only those become new objects. */
export function trade(quotes: readonly Quote[], share: number): Quote[] {
  return quotes.map((quote) => {
    if (Math.random() >= share) return quote;
    const step = (Math.random() - 0.5) * 0.8;
    return {
      ...quote,
      price: quote.price * (1 + step / 100),
      change: quote.change + step,
      move: step >= 0 ? 'up' : 'down',
    };
  });
}
