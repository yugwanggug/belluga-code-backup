import { ChevronDown } from "lucide-react";
import { FOREX_DISPLAY, FOREX_SYMBOLS, getTradingGameId, type ForexSymbol, type TradingGame } from "@/lib/tradingGames";

interface TradingGameSelectorProps {
  game: TradingGame;
  onSelectGame: (id: string) => void;
}

export function TradingGameSelector({ game, onSelectGame }: TradingGameSelectorProps) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3 px-3 py-2.5 sm:px-4" aria-label="거래 종목과 시간 선택">
      <div className="min-w-0">
        <label htmlFor="trade-symbol-select" className="mb-1 block text-xs font-semibold text-muted-foreground">
          종목 선택
        </label>
        <div className="relative">
          <select
            id="trade-symbol-select"
            data-testid="select-trade-symbol"
            value={game.symbol}
            onChange={(event) => onSelectGame(getTradingGameId(event.target.value as ForexSymbol, game.duration))}
            className="h-11 w-full appearance-none rounded-md border border-border bg-card py-2 pl-3 pr-9 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {FOREX_SYMBOLS.map(symbol => (
              <option key={symbol} value={symbol}>{FOREX_DISPLAY[symbol].name}</option>
            ))}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>
      <div>
        <span className="mb-1 block text-xs font-semibold text-muted-foreground">거래 시간</span>
        <div className="flex gap-1" role="group" aria-label="거래 시간 선택">
          {([180, 300] as const).map(duration => (
            <button
              key={duration}
              type="button"
              data-testid={`button-trade-duration-${duration}`}
              aria-pressed={game.duration === duration}
              onClick={() => onSelectGame(getTradingGameId(game.symbol, duration))}
              className={`h-11 min-w-12 rounded-md border px-2.5 text-sm font-semibold transition-colors ${
                game.duration === duration
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {duration / 60}분
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}