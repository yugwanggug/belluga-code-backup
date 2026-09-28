export const FOREX_SYMBOLS = ['NASDAQ100', 'SP500', 'HANGSENG', 'KOSPI', 'DAX', 'NIKKEI225'] as const;
export type ForexSymbol = typeof FOREX_SYMBOLS[number];

export const FOREX_DISPLAY: Record<ForexSymbol, { name: string; pair: string; flag: string }> = {
  NASDAQ100: { name: 'Nasdaq 100', pair: 'Nasdaq 100 Index', flag: '📈' },
  SP500: { name: 'S&P 500', pair: 'S&P 500 Index', flag: '📊' },
  HANGSENG: { name: 'Hang Seng', pair: 'Hang Seng Index', flag: '🇭🇰' },
  KOSPI: { name: 'KOSPI', pair: 'KOSPI Index', flag: '🇰🇷' },
  DAX: { name: 'DAX', pair: 'DAX Index', flag: '🇩🇪' },
  NIKKEI225: { name: 'Nikkei 225', pair: 'Nikkei 225 Index', flag: '🇯🇵' },
};

export const FINNHUB_TICKER_MAP: Record<ForexSymbol, string> = {
  NASDAQ100: '^NDX',
  SP500: '^GSPC',
  HANGSENG: '^HSI',
  KOSPI: '^KS11',
  DAX: '^GDAXI',
  NIKKEI225: '^N225',
};

export const TRADING_GAMES = [
  { id: 'NASDAQ100-180', symbol: 'NASDAQ100', duration: 180, label: 'Nasdaq 100 · 3분' },
  { id: 'NASDAQ100-300', symbol: 'NASDAQ100', duration: 300, label: 'Nasdaq 100 · 5분' },
  { id: 'SP500-180', symbol: 'SP500', duration: 180, label: 'S&P 500 · 3분' },
  { id: 'SP500-300', symbol: 'SP500', duration: 300, label: 'S&P 500 · 5분' },
  { id: 'HANGSENG-180', symbol: 'HANGSENG', duration: 180, label: 'Hang Seng · 3분' },
  { id: 'HANGSENG-300', symbol: 'HANGSENG', duration: 300, label: 'Hang Seng · 5분' },
  { id: 'KOSPI-180', symbol: 'KOSPI', duration: 180, label: 'KOSPI · 3분' },
  { id: 'KOSPI-300', symbol: 'KOSPI', duration: 300, label: 'KOSPI · 5분' },
  { id: 'DAX-180', symbol: 'DAX', duration: 180, label: 'DAX · 3분' },
  { id: 'DAX-300', symbol: 'DAX', duration: 300, label: 'DAX · 5분' },
  { id: 'NIKKEI225-180', symbol: 'NIKKEI225', duration: 180, label: 'Nikkei 225 · 3분' },
  { id: 'NIKKEI225-300', symbol: 'NIKKEI225', duration: 300, label: 'Nikkei 225 · 5분' },
] as const;

export type TradingGame = typeof TRADING_GAMES[number];

export function getTradingGameId(symbol: ForexSymbol, duration: 180 | 300): string {
  const game = TRADING_GAMES.find(g => g.symbol === symbol && g.duration === duration);
  if (!game) throw new Error(`지원하지 않는 거래 종목/시간: ${symbol} ${duration}`);
  return game.id;
}
