import assert from "node:assert/strict";
import { test } from "node:test";
import { getCurrentKstRoundWindow } from "./rounds";

test("current round window uses KST midnight, not the UTC date", () => {
  const beforeMidnight = getCurrentKstRoundWindow(180, new Date("2026-09-28T14:59:59.000Z"));
  assert.equal(beforeMidnight.dateKey, "2026-09-28");
  assert.equal(beforeMidnight.roundNumber, 480);
  assert.equal(beforeMidnight.start.toISOString(), "2026-09-28T14:57:00.000Z");
  assert.equal(beforeMidnight.end.toISOString(), "2026-09-28T15:00:00.000Z");

  const afterMidnight = getCurrentKstRoundWindow(180, new Date("2026-09-28T15:00:00.000Z"));
  assert.equal(afterMidnight.dateKey, "2026-09-29");
  assert.equal(afterMidnight.roundNumber, 1);
  assert.equal(afterMidnight.start.toISOString(), "2026-09-28T15:00:00.000Z");
});

test("five-minute round only contains orders from its own time window", () => {
  const round = getCurrentKstRoundWindow(300, new Date("2026-09-28T03:07:12.000Z"));
  assert.equal(round.roundNumber, 146);
  assert.equal(round.start.toISOString(), "2026-09-28T03:05:00.000Z");
  assert.equal(round.end.toISOString(), "2026-09-28T03:10:00.000Z");
});