# Secure Multiplayer XO (Tic-Tac-Toe)

A real-time, two-player Tic-Tac-Toe game built with **Flutter**, **Node.js**, **Socket.IO** and **MongoDB**. Players meet in rooms, and every move is sent **encrypted with AES-256-CBC and signed with HMAC-SHA256**, to show secure client-server communication.

Made for a **Distributed Systems** course. The assignment: *two clients play Tic-Tac-Toe with moves sent through a central server; the server manages the board and checks the winner.*

> **Credit:** this project started from [Rivaan Ranawat](https://github.com/RivaanRanawat)'s tutorial,
> [Flutter Multiplayer TicTacToe](https://github.com/RivaanRanawat/flutter-multiplayer-tictactoe)
> ([video](https://youtu.be/Aut-wfXacXg)). The room system, socket setup and the glowing UI come from it.
> The git history keeps the tutorial's original commits first, so you can see exactly what I changed on top.
> See [What I added](#what-i-added) for my own work.

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/menu.png" width="200" alt="Main menu with server status"><br><sub>Main menu</sub></td>
    <td align="center"><img src="docs/screenshots/lobby.png" width="200" alt="Waiting room showing the room ID"><br><sub>Waiting room</sub></td>
    <td align="center"><img src="docs/screenshots/join.png" width="200" alt="Join room screen"><br><sub>Joining with the room ID</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/game-player1.png" width="200" alt="Player 1 view: your turn"><br><sub>Player 1 (X): "Your turn"</sub></td>
    <td align="center"><img src="docs/screenshots/game-player2.png" width="200" alt="Player 2 view: Ali's turn"><br><sub>Player 2 (O), same moment</sub></td>
    <td align="center"><img src="docs/screenshots/round-won.png" width="200" alt="Round won dialog; score 1-0; loser starts"><br><sub>Round won: score 1-0, and the loser starts next</sub></td>
  </tr>
</table>

## Quick start

**Just want to play?** You don't need this repo. Open the link the host sends you, on a phone or a computer.

**Want to run your own copy?** You need [Flutter](https://docs.flutter.dev/get-started/install) 3.38+, [Node.js](https://nodejs.org) 20.19+ and a free [MongoDB Atlas](#setting-up-mongodb-atlas) database. Then:

```bash
git clone https://github.com/AbdElRahman927/secure-multiplayer-xo.git
cd secure-multiplayer-xo/server
npm install
npm run setup          # creates server/.env and app_config.json with a matching secret key
# paste your MongoDB connection string into server/.env (MONGODB_URI=...)
cd ..
flutter pub get
flutter build web --release --dart-define-from-file=app_config.json
cd server
npm start              # then open http://localhost:3000 in two tabs
```
To let friends join over the internet, see [Playing over the internet](#playing-over-the-internet-free-from-your-own-pc).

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

### 6. Easy to run and to share
- `npm run setup` creates both config files with one matching secret key.
- The Node server also serves the web version of the game, and the web app connects back to the address it was opened from. With a free Cloudflare tunnel, one link lets anyone play from a phone or computer (see [Playing over the internet](#playing-over-the-internet-free-from-your-own-pc)).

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

A note on the security: the app and the server share one key, and that key is built into the app, so this shows *how* encryption and message checks work rather than protecting against someone who takes the app apart. When the game is shared over the internet through a Cloudflare tunnel, the link uses HTTPS/WSS (TLS), which is what protects the connection in practice.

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
  scripts/setup.js                npm run setup: creates .env and app_config.json
  test/                           server tests
test/                             app tests
docs/screenshots/                 README images
```

---

## Setting up MongoDB Atlas

The server keeps its rooms in MongoDB. A free Atlas cluster is enough:

1. Sign up at [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas) and create a **free (M0)** cluster.
2. **Database Access → Add New Database User.** Choose a username and a password, and keep the password somewhere safe. Avoid `@ : / ? # %` in it, or URL-encode them.
3. **Network Access → Add IP Address.** Add your own IP. If the server will run somewhere with changing addresses (for example a cloud host), use **Allow Access from Anywhere** (`0.0.0.0/0`); the username and password still protect the database.
4. **Database → Connect → Drivers.** Copy the connection string. It looks like:
   ```
   mongodb+srv://<user>:<password>@<cluster>.xxxxx.mongodb.net/?retryWrites=true&w=majority&appName=<cluster>
   ```
5. Put your password in place of `<password>`, and add the database name `tictactoe` right after `.mongodb.net/` (before the `?`). Paste the result into `server/.env` as `MONGODB_URI=...`.

Never commit `server/.env` or `app_config.json`: they hold your password and key, and `.gitignore` already leaves them out.

## Running it locally

1. **Install and set up the server**
   ```bash
   cd server
   npm install
   npm run setup
   ```
   `npm run setup` creates `server/.env` and `app_config.json`, and makes one secret key for encrypting moves that both use. It is safe to run again: it keeps your values and only puts the two files back in step if their keys differ. Fill in `MONGODB_URI` in `server/.env` (see [above](#setting-up-mongodb-atlas)).

   Other settings in `server/.env`: `PORT` (default 3000) and `LOG_ENCRYPTION` (`true` prints every move as plain text and cipher text).

2. **Start the server**
   ```bash
   npm start        # or: npm run dev   (restarts on changes)
   ```
   You should see `Connection successful!`.

3. **Run the app.** Either way, open it twice (two browser tabs, or a phone and an emulator), create a room in one, and join with the room ID in the other.
   - **Web, served by the Node server:** build once, then open http://localhost:3000.
     ```bash
     flutter pub get
     flutter build web --release --dart-define-from-file=app_config.json
     ```
     Restart the server after building, so it finds the new files.
   - **While developing** (hot reload; Chrome, Android emulator or a desktop):
     ```bash
     flutter run --dart-define-from-file=app_config.json
     ```
     With `SERVER_URL` empty in `app_config.json`, the app uses the server on your computer (`10.0.2.2:3000` from the Android emulator). For a phone on the same Wi-Fi, set `SERVER_URL` to `http://<your PC's local IP>:3000`.

**Common problems**
- *Server says `MONGODB_URI is not set` or `MOVE_SECRET_KEY must be 64 hex characters`:* run `npm run setup` and fill in `MONGODB_URI`.
- *Server can't connect to MongoDB:* check the password in the link, the `/tictactoe` part, and that your IP is in Atlas **Network Access**.
- *The app says the encryption key is missing:* you started it without `--dart-define-from-file=app_config.json`.
- *Moves are ignored and the server prints `[secure] Rejected a move`:* the app was built with a different key. Run `npm run setup`, then rebuild the app.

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

## Credit and license

- Original tutorial and code: [Rivaan Ranawat](https://github.com/RivaanRanawat), [flutter-multiplayer-tictactoe](https://github.com/RivaanRanawat/flutter-multiplayer-tictactoe) ([video](https://youtu.be/Aut-wfXacXg)).
- The changes listed in [What I added](#what-i-added) are my own work, built on top of it for my Distributed Systems course.
- The original repository has no license, so this repository doesn't add one either. The tutorial's code remains its author's. If you want to reuse something here, please credit both and check with the original author for the tutorial parts.
