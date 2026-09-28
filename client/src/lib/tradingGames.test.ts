import assert from "node:assert/strict";
import { test } from "node:test";
import { FOREX_SYMBOLS, getTradingGameId, TRADING_GAMES } from "./tradingGames";

test("모든 종목의 3분·5분 선택이 실제 거래 게임으로 연결된다", () => {
  for (const symbol of FOREX_SYMBOLS) {
    for (const duration of [180, 300] as const) {
      const id = getTradingGameId(symbol, duration);
      const game = TRADING_GAMES.find(g => g.id === id);
      assert.equal(game?.symbol, symbol);
      assert.equal(game?.duration, duration);
    }
  }
});