const mongoose = require("mongoose");
const playerSchema = require("./player");

const roomSchema = new mongoose.Schema({
  occupancy: {
    type: Number,
    default: 2,
  },
  // Points a player needs to win the whole game.
  maxRounds: {
    type: Number,
    default: 6,
  },
  currentRound: {
    required: true,
    type: Number,
    default: 1,
  },
  players: [playerSchema],
  isJoin: {
    type: Boolean,
    default: true,
  },
  turn: playerSchema,
  turnIndex: {
    type: Number,
    default: 0,
  },
  // Who started the current round (0 = player 1, 1 = player 2).
  // Player 1 starts the first round; after that the loser starts.
  starterIndex: {
    type: Number,
    default: 0,
  },
  // The 9 cells of the board, row by row: "", "X" or "O".
  board: {
    type: [String],
    default: () => Array(9).fill(""),
  },
});

const roomModel = mongoose.model("Room", roomSchema);
module.exports = roomModel;
