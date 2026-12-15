# Secure Multiplayer XO (Tic-Tac-Toe)

A real-time, two-player Tic-Tac-Toe game built with **Flutter**, **Node.js**, **Socket.IO** and **MongoDB**. Players meet in rooms, and every move is sent **encrypted with AES-256-CBC and signed with HMAC-SHA256**, to show secure client-server communication.

Made for a **Distributed Systems** course. The assignment: *two clients play Tic-Tac-Toe with moves sent through a central server; the server manages the board and checks the winner.*

> **Credit:** this project started from [Rivaan Ranawat](https://github.com/RivaanRanawat)'s tutorial,
> [Flutter Multiplayer TicTacToe](https://github.com/RivaanRanawat/flutter-multiplayer-tictactoe)
> ([video](https://youtu.be/Aut-wfXacXg)). The room system, socket setup and the glowing UI come from it.
> The git history keeps the tutorial's original commits first, so you can see exactly what I changed on top.
> See [What I added](#what-i-added) for my own work.

---

## What I added

### 1. Encrypted moves (AES-256-CBC + HMAC-SHA256)
Every move travels encrypted, in both directions: from the player's app to the server, and from the server back to both players.

- **The plain text is a sentence**, e.g. `player 1 played X in block 8` (blocks are numbered 1-9, row by row).
- **AES-256-CBC** hides the move. Each message gets a fresh random 16-byte IV, so the same move never looks the same twice.
- **HMAC-SHA256** (encrypt-then-MAC) makes sure nobody changed the message on the way. A changed message, or one made with a different key, is rejected.
- **Two keys from one secret:** the shared `MOVE_SECRET_KEY` (32 bytes) gives a separate AES key and HMAC key, so the same key is never used for both jobs.
- **Same code on both sides:** [`server/secure.js`](server/secure.js) (Node's built-in `crypto`) and [`lib/resources/secure_channel.dart`](lib/resources/secure_channel.dart) (`pointycastle`).
- **Visible in the terminal:** the server prints each move as cipher text and plain text, so you can see it working:

```
[secure] Move received
   cipher text : iv=97WNlgif1Y97MhERt5OcWQ== mac=kBtmFv+CG9aWQ/pD...
                 data=PHop25ZshnatxLmM9jMk1i8D2G5NhBw8mj3pNdbq/k4=
   decrypted   : player 2 played O in block 4

[secure] Move sent to both players
   plain text  : player 2 played O in block 4
   cipher text : iv=eOBPSttwg4oXOb2gVRi9Sw== mac=F3ZGEZ8pzSR1V6B5...
                 data=cFTFtt0d82w6mngyMCHhwyLz+45ANRwi/98j0e6dbQQ=
   decrypts to : player 2 played O in block 4 (matches)
```

### 2. The server runs the game
In the tutorial, each phone checked for a winner on its own and reported it, so a single win could be counted twice. Now the server is the referee:
- It keeps the board, checks wins and draws, and keeps the score.
- It ignores moves that come out of turn, land on a taken square, or claim to be the other player.
- It handles one move at a time per room, so two fast taps can't both slip in.

### 3. Fair turns
Player 1 (X) starts the first round. After that, **the player who lost starts the next round**. After a draw, the player who went second starts. First to 6 points wins the game.

### 4. Reliability and polish
- If a player leaves or disconnects, the other player is told, and the room is removed from the database.
- At the end of a game, the app returns to the menu instead of leaving a blank screen.
- Screens remove their socket listeners when they close, so events don't pile up from one game to the next.
- The main menu shows whether the server is connected, and the waiting room has a **Copy room ID** button.
- Clear error messages for an empty nickname, an unknown room or a full room.

### 5. Up to date and configurable
- Updated to Flutter 3.38 / Dart 3, Socket.IO 4, Express 5 and Mongoose 9. The server now has only 3 dependencies.
- Secrets live in git-ignored files (`server/.env`, `app_config.json`), with example files to copy.
- The server address is set at build time, so the same app can run against a local or a hosted server.
- Tests on both sides, including a shared test vector: the Dart app and the Node server must produce **exactly the same encrypted bytes** for the same input, which proves they are compatible.

---

## How a move travels

```
 Player's app                          Server                              Both players
 ------------                          ------                              ------------
 "player 1 played X in block 5"
   -> AES-256-CBC (random IV)
   -> HMAC-SHA256
   -> emit "tap" {iv, data, mac}  -->  check HMAC, decrypt
                                       check: right player? their turn?
                                       square free?
                                       update board in MongoDB,
                                       check win / draw
                                       encrypt the move again  -------->  check HMAC, decrypt
                                       emit "tapped" {iv, data, mac}       place X or O on the board
```

A note on the security: the app and the server share one key, and that key is built into the app, so this shows *how* encryption and message checks work rather than protecting against someone who takes the app apart. On the internet, the hosted server also uses HTTPS/WSS (TLS), which is what protects the connection in practice.

---

## Tech stack

| Part | Technology |
|---|---|
| App | Flutter (Android, iOS, web, desktop), Provider, socket_io_client, pointycastle |
| Server | Node.js, Express 5, Socket.IO 4, Mongoose 9 |
| Database | MongoDB Atlas |
| Security | AES-256-CBC, HMAC-SHA256, random IVs (Node `crypto` / pointycastle) |

## Project structure

```
lib/
  resources/secure_channel.dart   AES-256-CBC + HMAC (app side)
  resources/socket_client.dart    server address, connection status
  resources/socket_methods.dart   sends and receives game events
  models/move.dart                "player 1 played X in block 5" <-> move
  provider/room_data_provider.dart  board, players and scores shown on screen
  screens/, views/, widgets/      UI
server/
  index.js                        Socket.IO events, game flow
  secure.js                       AES-256-CBC + HMAC (server side)
  game.js                         rules: winner, draw, move sentences, who starts
  models/                         Room and Player (MongoDB)
  test/                           server tests
test/                             app tests
```

---

## Running it locally

**You need:** Flutter 3.38+, Node.js 20.19+, and a free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) cluster.

**1. Server**
```bash
cd server
npm install
cp .env.example .env
```
Fill in `server/.env`:
- `MONGODB_URI`: your Atlas connection string, with `/tictactoe` before the `?`.
- `MOVE_SECRET_KEY`: 64 hex characters. Make one with:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

Then start it:
```bash
npm start        # or: npm run dev   (restarts on changes)
```
You should see `Connection successful!`.

**2. App**
```bash
cp app_config.example.json app_config.json
```
Put the **same** `MOVE_SECRET_KEY` in `app_config.json`. Leave `SERVER_URL` empty to use your own computer: `localhost:3000`, or `10.0.2.2:3000` from the Android emulator. Then run:
```bash
flutter pub get
flutter run --dart-define-from-file=app_config.json
```
Open the app twice (two browser tabs, or a phone and an emulator). Create a room in one, then join with the room ID in the other.

## Playing over the internet (free, from your own PC)

The server also hosts the web version of the game, and the web version connects back to whatever address it was opened from. So one public link is all players need, with nothing to install. [Cloudflare quick tunnels](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/) give that link for free, with no account.

**Once:** install `cloudflared` (Windows: `winget install Cloudflare.cloudflared`), then build the web app:
```bash
flutter build web --release --dart-define-from-file=app_config.json
```

**Each time you want to play**, in two terminals:
```bash
cd server && npm start
```
```bash
cloudflared tunnel --url http://localhost:3000
```
`cloudflared` prints an address like `https://some-random-words.trycloudflare.com`. Send it to your friends and open it yourself; it works on phones and computers.

Good to know:
- It works only while your PC and both terminals are running.
- The address is new every time you start the tunnel (the web app picks it up on its own; no rebuild needed).
- Quick tunnels are meant for testing and demos, with no uptime guarantee.
- After changing the Flutter code, run `flutter build web` again and restart the server.

## Tests
```bash
cd server && npm test     # game rules + encryption
flutter test              # encryption + move sentences
```
