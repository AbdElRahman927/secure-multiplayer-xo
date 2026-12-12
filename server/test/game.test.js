const test = require("node:test");
const assert = require("node:assert/strict");
const {
  findWinner,
  isBoardFull,
  isValidCellIndex,
  cleanNickname,
  describeMove,
  parseMove,
  nextStarter,
} = require("../game");

const board = (s) => s.split("").map((c) => (c === "." ? "" : c));

test("finds a winning row, column and diagonal", () => {
  assert.equal(findWinner(board("XXX" + "OO." + "...")), "X");
  assert.equal(findWinner(board("OX." + "OX." + "O..")), "O");
  assert.equal(findWinner(board("X.O" + ".XO" + "..X")), "X");
  assert.equal(findWinner(board("X.O" + ".OX" + "O..")), "O");
});

test("no winner on an unfinished or drawn board", () => {
  assert.equal(findWinner(board(".........")), null);
  assert.equal(findWinner(board("XOX" + "XOO" + "OXX")), null);
});

test("a full board is detected", () => {
  assert.equal(isBoardFull(board("XOX" + "XOO" + "OXX")), true);
  assert.equal(isBoardFull(board("XOX" + "XO." + "OXX")), false);
});

test("only cells 0-8 are valid", () => {
  assert.equal(isValidCellIndex(0), true);
  assert.equal(isValidCellIndex(8), true);
  assert.equal(isValidCellIndex(9), false);
  assert.equal(isValidCellIndex(-1), false);
  assert.equal(isValidCellIndex("3"), false);
  assert.equal(isValidCellIndex(1.5), false);
});

test("nicknames are trimmed and capped", () => {
  assert.equal(cleanNickname("  Ali  "), "Ali");
  assert.equal(cleanNickname(undefined), "");
  assert.equal(cleanNickname("x".repeat(40)).length, 20);
});

test("moves are written as sentences with blocks numbered 1-9", () => {
  assert.equal(describeMove(1, "X", 7), "player 1 played X in block 8");
  assert.equal(describeMove(2, "O", 0), "player 2 played O in block 1");
});

test("move sentences are read back", () => {
  assert.deepEqual(parseMove("player 1 played X in block 8"), {
    playerNumber: 1,
    letter: "X",
    index: 7,
  });
  assert.equal(parseMove("player 3 played X in block 8"), null);
  assert.equal(parseMove("player 1 played Z in block 8"), null);
  assert.equal(parseMove("player 1 played X in block 0"), null);
  assert.equal(parseMove("hello"), null);
});

test("the loser starts the next round; after a draw the other player starts", () => {
  assert.equal(nextStarter(0, 0), 1); // player 1 won -> player 2 starts
  assert.equal(nextStarter(0, 1), 0); // player 2 won -> player 1 starts
  assert.equal(nextStarter(1, 1), 0);
  assert.equal(nextStarter(0, null), 1); // draw, player 1 had started
  assert.equal(nextStarter(1, null), 0);
});
