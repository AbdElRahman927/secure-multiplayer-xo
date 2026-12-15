// One-time setup: `npm run setup` (from the server folder).
//
// - Creates server/.env from .env.example if it does not exist yet.
// - Makes a new MOVE_SECRET_KEY if there is no valid one.
// - Writes the same key into app_config.json (the app's build settings),
//   so the app and the server always share the same key.
//
// Safe to run again: existing values are kept. The key is never printed.

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const serverDir = path.join(__dirname, "..");
const rootDir = path.join(serverDir, "..");
const envPath = path.join(serverDir, ".env");
const envExamplePath = path.join(serverDir, ".env.example");
const configPath = path.join(rootDir, "app_config.json");
const configExamplePath = path.join(rootDir, "app_config.example.json");

const isValidKey = (value) => /^[0-9a-fA-F]{64}$/.test(value || "");
const done = [];

// --- server/.env -------------------------------------------------------------
const envExisted = fs.existsSync(envPath);
const envText = fs.readFileSync(envExisted ? envPath : envExamplePath, "utf8");
const lines = envText.split(/\r?\n/);
const read = (name) => {
  const line = lines.find((l) => l.startsWith(`${name}=`));
  return line === undefined ? undefined : line.slice(name.length + 1).trim();
};

let key = read("MOVE_SECRET_KEY");
let envChanged = !envExisted;
if (!isValidKey(key)) {
  key = crypto.randomBytes(32).toString("hex");
  const i = lines.findIndex((l) => l.startsWith("MOVE_SECRET_KEY="));
  if (i === -1) lines.push(`MOVE_SECRET_KEY=${key}`);
  else lines[i] = `MOVE_SECRET_KEY=${key}`;
  envChanged = true;
  done.push("made a new secret key for encrypting moves");
}
if (envChanged) {
  fs.writeFileSync(envPath, lines.join("\n"));
  done.push(envExisted ? "updated server/.env" : "created server/.env");
}

// --- app_config.json ---------------------------------------------------------
let config = {};
for (const file of [configPath, configExamplePath]) {
  try {
    config = JSON.parse(fs.readFileSync(file, "utf8"));
    break;
  } catch {
    // Missing or not valid JSON: try the next file.
  }
}
const configExisted = fs.existsSync(configPath);
if (typeof config.SERVER_URL !== "string") config.SERVER_URL = "";
if (!configExisted || config.MOVE_SECRET_KEY !== key) {
  config.MOVE_SECRET_KEY = key;
  fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`);
  done.push(
    configExisted
      ? "updated app_config.json to use the same key as server/.env"
      : "created app_config.json with the same key as server/.env",
  );
}

// --- Report ------------------------------------------------------------------
console.log(done.length ? done.map((d) => `- ${d}`).join("\n") : "- everything was already set up");

const uri = read("MONGODB_URI") || "";
if (!uri.startsWith("mongodb") || uri.includes("<")) {
  console.log(`
Next: put your MongoDB connection string in server/.env (MONGODB_URI=...).
See "Setting up MongoDB Atlas" in the README.`);
} else {
  console.log(`
MONGODB_URI is set. Start the server with: npm start`);
}
