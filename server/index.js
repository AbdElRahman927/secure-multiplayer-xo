// importing modules
const express = require("express");
const fs = require("fs");
const http = require("http");
const path = require("path");
const mongoose = require("mongoose");
const { Server } = require("socket.io");
const Room = require("./models/room");
const { createSecureChannel } = require("./secure");
const {
  findWinner,
  isBoardFull,
  isValidCellIndex,
  cleanNickname,
  describeMove,
  parseMove,
  nextStarter,
} = require("./game");

const port = process.env.PORT || 3000;
const DB = process.env.MONGODB_URI;
if (!DB) {
  console.error("MONGODB_URI is not set. Copy .env.example to .env and fill it in.");
  process.exit(1);
}

let secure;
try {
  secure = createSecureChannel(process.env.MOVE_SECRET_KEY);
} catch (e) {
  console.error(`${e.message} Copy .env.example to .env and fill it in.`);
  process.exit(1);
}
// Prints every move as cipher text and plain text. Set LOG_ENCRYPTION=false to hide it.
const LOG_ENCRYPTION = process.env.LOG_ENCRYPTION !== "false";
const short = (text, max = 60) => (text.length > max ? `${text.slice(0, max)}...` : text);
function logCipher(label, message) {
  console.log(`   ${label.padEnd(12)}: iv=${message.iv} mac=${short(message.mac, 16)}`);
  console.log(`   ${"".padEnd(12)}  data=${short(message.data)}`);
}

const app = express();
app.use(express.json());

// If the Flutter web app has been built (flutter build web), serve it too, so one
// address gives players both the game page and the live connection.
const WEB_DIR = path.resolve(__dirname, process.env.WEB_DIR || "../build/web");
const hasWebApp = fs.existsSync(path.join(WEB_DIR, "index.html"));
if (hasWebApp) {
  app.use(express.static(WEB_DIR));
} else {
  app.get("/", (req, res) => {
    res.send("Tic-tac-toe server is running. Build the web app to play here.");
  });
}

// Simple endpoint so a browser or the host's health check can see the server is up.
app.get("/health", (req, res) => {
  res.json({ status: "ok", database: mongoose.connection.readyState === 1 });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || "*",
    methods: ["GET", "POST"],
  },
});

// Plain copy of a room document, taken at the moment it is sent.
const snapshot = (room) => JSON.parse(JSON.stringify(room));

// Runs room updates one at a time, so two fast taps can't both read the same old board.
const roomQueues = new Map();
function withRoomLock(roomId, task) {
  const previous = roomQueues.get(roomId) || Promise.resolve();
  const current = previous.catch(() => {}).then(task);
  roomQueues.set(roomId, current);
  current
    .catch(() => {})
    .finally(() => {
      if (roomQueues.get(roomId) === current) roomQueues.delete(roomId);
    });
  return current;
}

// Sends a move sentence to both players, encrypted.
function sendMove(roomId, sentence) {
  const message = secure.encrypt(sentence);
  io.to(roomId).emit("tapped", message);
  if (LOG_ENCRYPTION) {
    const check = secure.decrypt(message);
    console.log(`\n[secure] Move sent to both players`);
    console.log(`   ${"plain text".padEnd(12)}: ${sentence}`);
    logCipher("cipher text", message);
    console.log(
      `   ${"decrypts to".padEnd(12)}: ${check} ${check === sentence ? "(matches)" : "(MISMATCH)"}`
    );
  }
}

// Ends a room when a player leaves or disconnects, and tells the other player.
async function leaveRoom(socket) {
  const roomId = socket.data.roomId;
  if (!roomId) return;
  socket.data.roomId = undefined;
  socket.leave(roomId);
  await withRoomLock(roomId, async () => {
    const room = await Room.findByIdAndDelete(roomId);
    if (room) {
      socket.to(roomId).emit("opponentLeft", "Your opponent left the game.");
    }
  });
}

io.on("connection", (socket) => {
  socket.on("createRoom", async ({ nickname } = {}) => {
    nickname = cleanNickname(nickname);
    if (!nickname) {
      socket.emit("errorOccurred", "Please enter a nickname.");
      return;
    }
    try {
      await leaveRoom(socket);
      const room = new Room();
      const player = {
        socketID: socket.id,
        nickname,
        playerType: "X",
      };
      room.players.push(player);
      room.turn = player;
      await room.save();

      const roomId = room._id.toString();
      socket.join(roomId);
      socket.data.roomId = roomId;
      socket.emit("createRoomSuccess", snapshot(room));
    } catch (e) {
      console.error("createRoom failed:", e);
      socket.emit("errorOccurred", "Could not create the room. Please try again.");
    }
  });

  socket.on("joinRoom", async ({ nickname, roomId } = {}) => {
    nickname = cleanNickname(nickname);
    roomId = String(roomId ?? "").trim();
    if (!nickname) {
      socket.emit("errorOccurred", "Please enter a nickname.");
      return;
    }
    if (!/^[0-9a-fA-F]{24}$/.test(roomId)) {
      socket.emit("errorOccurred", "Please enter a valid room ID.");
      return;
    }
    try {
      await withRoomLock(roomId, async () => {
        const room = await Room.findById(roomId);
        if (!room) {
          socket.emit("errorOccurred", "Room not found. Check the ID and try again.");
          return;
        }
        if (!room.isJoin) {
          socket.emit("errorOccurred", "The game is in progress, try again later.");
          return;
        }
        if (room.players.some((p) => p.socketID === socket.id)) {
          socket.emit("errorOccurred", "You are already in this room.");
          return;
        }

        await leaveRoom(socket);
        room.players.push({
          nickname,
          socketID: socket.id,
          playerType: "O",
        });
        room.isJoin = false;
        await room.save();

        socket.join(roomId);
        socket.data.roomId = roomId;
        const data = snapshot(room);
        socket.emit("joinRoomSuccess", data);
        io.to(roomId).emit("updateRoom", data);
      });
    } catch (e) {
      console.error("joinRoom failed:", e);
      socket.emit("errorOccurred", "Could not join the room. Please try again.");
    }
  });

  // Moves arrive encrypted ({ iv, data, mac }); the plain text is a sentence
  // like "player 1 played X in block 5".
  socket.on("tap", async (message) => {
    let sentence;
    try {
      sentence = secure.decrypt(message);
    } catch (e) {
      console.warn(`[secure] Rejected a move from ${socket.id}: ${e.message}`);
      return;
    }
    if (LOG_ENCRYPTION) {
      console.log(`\n[secure] Move received`);
      logCipher("cipher text", message);
      console.log(`   ${"decrypted".padEnd(12)}: ${sentence}`);
    }
    const move = parseMove(sentence);
    const roomId = socket.data.roomId;
    if (!move || !isValidCellIndex(move.index) || !roomId) return;
    const { index } = move;
    try {
      await withRoomLock(roomId, async () => {
        const room = await Room.findById(roomId);
        // Ignore taps that are not allowed: game not started, not your turn, cell taken.
        if (!room || room.isJoin) return;
        if (room.turn?.socketID !== socket.id) return;
        if (room.board[index] !== "") return;
        // The sentence must describe the player who is really moving.
        const playerIndex = room.turnIndex;
        const choice = room.turn.playerType; // X or O
        if (move.playerNumber !== playerIndex + 1 || move.letter !== choice) {
          console.warn(`[secure] Move does not match the player: "${sentence}"`);
          return;
        }

        room.board.set(index, choice);
        room.turnIndex = playerIndex === 0 ? 1 : 0;
        room.turn = room.players[room.turnIndex];
        const played = describeMove(playerIndex + 1, choice, index);

        const winnerType = findWinner(room.board);
        const roundOver = winnerType !== null || isBoardFull(room.board);
        if (!roundOver) {
          await room.save();
          sendMove(roomId, played);
          return;
        }

        const winner = winnerType
          ? room.players.find((p) => p.playerType === winnerType)
          : null;
        if (winner) winner.points += 1;
        // Show everyone the finished board first.
        sendMove(roomId, played);

        if (winner && winner.points >= room.maxRounds) {
          io.to(roomId).emit("endGame", {
            winner: snapshot(winner),
            room: snapshot(room),
          });
          await Room.findByIdAndDelete(roomId);
          for (const s of await io.in(roomId).fetchSockets()) {
            s.data.roomId = undefined;
            s.leave(roomId);
          }
          return;
        }

        // Start the next round with an empty board. The loser plays first.
        const winnerIndex = winner ? room.players.indexOf(winner) : null;
        room.starterIndex = nextStarter(room.starterIndex, winnerIndex);
        room.turnIndex = room.starterIndex;
        room.turn = room.players[room.turnIndex];
        room.board = Array(9).fill("");
        room.currentRound += 1;
        await room.save();
        io.to(roomId).emit("roundOver", {
          winner: winner ? winner.nickname : null,
          room: snapshot(room),
        });
      });
    } catch (e) {
      console.error("tap failed:", e);
    }
  });

  socket.on("leaveRoom", () => {
    leaveRoom(socket).catch((e) => console.error("leaveRoom failed:", e));
  });

  socket.on("disconnect", () => {
    leaveRoom(socket).catch((e) => console.error("disconnect cleanup failed:", e));
  });
});

mongoose
  .connect(DB)
  .then(() => {
    console.log("Connection successful!");
  })
  .catch((e) => {
    console.error("MongoDB connection failed:", e.message);
  });

server.listen(port, "0.0.0.0", () => {
  console.log(`Server started and running on port ${port}`);
  if (hasWebApp) {
    console.log(`Web game: http://localhost:${port} (share it with: cloudflared tunnel --url http://localhost:${port})`);
  } else {
    console.log("Web game not built yet; run flutter build web to serve it from here.");
  }
});
