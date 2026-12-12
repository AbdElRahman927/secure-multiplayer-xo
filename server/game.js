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

// Moves travel as plain sentences (before encryption), e.g. "player 1 played X in block 5".
// Player 1 is X and player 2 is O; blocks are numbered 1-9, row by row.
function describeMove(playerNumber, letter, index) {
  return `player ${playerNumber} played ${letter} in block ${index + 1}`;
}

/** Reads a move sentence back. Returns null if it is not one. */
function parseMove(text) {
  const match = /^player ([12]) played ([XO]) in block ([1-9])$/.exec(String(text).trim());
  if (!match) return null;
  return {
    playerNumber: Number(match[1]),
    letter: match[2],
    index: Number(match[3]) - 1,
  };
}

/**
 * Who starts the next round (0 = player 1, 1 = player 2).
 * The loser starts; after a draw, the player who went second this round starts.
 */
function nextStarter(starterIndex, winnerIndex) {
  if (winnerIndex === 0 || winnerIndex === 1) return 1 - winnerIndex;
  return 1 - starterIndex;
}

module.exports = {
  findWinner,
  isBoardFull,
  isValidCellIndex,
  cleanNickname,
  describeMove,
  parseMove,
  nextStarter,
};
