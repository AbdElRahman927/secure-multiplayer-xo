// Pure game rules, kept separate from sockets and the database so they are easy to test.

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8], // rows
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8], // columns
  [0, 4, 8],
  [2, 4, 6], // diagonals
];

/** Returns "X" or "O" if that mark has three in a row, otherwise null. */
function findWinner(board) {
  for (const [a, b, c] of WIN_LINES) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  return null;
}

function isBoardFull(board) {
  return board.every((cell) => cell !== "");
}

function isValidCellIndex(index) {
  return Number.isInteger(index) && index >= 0 && index <= 8;
}

function cleanNickname(nickname) {
  return String(nickname ?? "")
    .trim()
    .slice(0, 20);
}

module.exports = { findWinner, isBoardFull, isValidCellIndex, cleanNickname };
