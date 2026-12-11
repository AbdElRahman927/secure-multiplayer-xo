const test = require("node:test");
const assert = require("node:assert/strict");
const { findWinner, isBoardFull, isValidCellIndex, cleanNickname } = require("../game");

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
