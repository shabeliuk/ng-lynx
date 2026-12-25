/**
 * The app's work, as plain TypeScript: the Background Thread, the Main Thread and the web page all
 * run this file, so a comparison never compares two implementations.
 */

export interface Quote {
  symbol: string;
  last: number;
  /** Percent, against the first trade of the feed. */
  change: number;
  volume: number;
}

export const SYMBOLS = 100;
export const TRADES = 20_000;
/** How many rows a new feed changes: about what a phone shows at once. */
export const SHOWN = 20;

/** The same numbers every run, on every engine. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

const symbolName = (index: number): string => `SYM${index < 10 ? '0' : ''}${index}`;

/** What a server would send: 20,000 trades as JSON, about 1 MB. */
export function makeFeed(): string {
  const next = random(42);
  const trades: Array<{ s: string; p: number; q: number; t: number }> = [];
  for (let i = 0; i < TRADES; i++) {
    const symbol = Math.floor(next() * SYMBOLS);
    trades.push({
      s: symbolName(symbol),
      p: Math.round((100 + symbol + next() * 10) * 100) / 100,
      q: 1 + Math.floor(next() * 500),
      t: 1_700_000_000_000 + i * 50,
    });
  }
  return JSON.stringify(trades);
}

/** An ordinary piece of app logic: parse a response, group it, and sort the result for the screen. */
export function digestFeed(feed: string, round: number): Quote[] {
  const trades = JSON.parse(feed) as Array<{ s: string; p: number; q: number; t: number }>;
  const bySymbol = new Map<string, { first: number; last: number; volume: number }>();
  for (const trade of trades) {
    const entry = bySymbol.get(trade.s);
    if (entry) {
      entry.last = trade.p;
      entry.volume += trade.q;
    } else {
      bySymbol.set(trade.s, { first: trade.p, last: trade.p, volume: trade.q });
    }
  }
  const quotes: Quote[] = [];
  bySymbol.forEach((entry, symbol) => {
    const last = entry.last + (round % 7) / 10;
    quotes.push({ symbol, last, change: ((last - entry.first) / entry.first) * 100, volume: entry.volume + round });
  });
  return quotes.sort((a, b) => b.volume - a.volume).slice(0, SHOWN);
}

/** Work of a known length, whatever the engine's speed: `ms` milliseconds without a pause. */
export function burn(ms: number): void {
  const end = Date.now() + ms;
  while (Date.now() < end);
}

/** New prices for the first `count` rows, so that nearly all the cost is Angular's and the renderer's. */
export function nextQuotes(quotes: readonly Quote[], round: number, count: number): Quote[] {
  return quotes.slice(0, count).map((quote, index) => {
    const move = Math.sin(round * 0.7 + index) * 0.4;
    return { ...quote, last: quote.last + move, change: quote.change + move / 2 };
  });
}

export function firstQuotes(): Quote[] {
  return Array.from({ length: SYMBOLS }, (_, index) => ({
    symbol: symbolName(index),
    last: 100 + index,
    change: 0,
    volume: 1000 - index,
  }));
}
