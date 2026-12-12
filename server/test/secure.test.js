const test = require("node:test");
const assert = require("node:assert/strict");
const { createSecureChannel } = require("../secure");

// Shared with test/secure_channel_test.dart in the app: both sides must
// produce exactly this message, which proves Dart and Node agree.
const KEY = "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f";
const IV = Buffer.from("a0a1a2a3a4a5a6a7a8a9aaabacadaeaf", "hex");
const MOVE = "player 1 played X in block 5";
const VECTOR = {
  iv: "oKGio6SlpqeoqaqrrK2urw==",
  data: "gUbcOHpK5zwTkpvZvl3Nd+IDU7nP+2NSRyWZP8qD5GE=",
  mac: "ntk8HwYK1f2omx4Vl2hCbI4dYLKvYnuknyiiXzHod4c=",
};

const channel = createSecureChannel(KEY);

test("matches the shared test vector", () => {
  assert.deepEqual(channel.encrypt(MOVE, IV), VECTOR);
  assert.equal(channel.decrypt(VECTOR), MOVE);
});

test("round-trips a move with a random IV", () => {
  const a = channel.encrypt(MOVE);
  const b = channel.encrypt(MOVE);
  assert.notEqual(a.data, b.data, "same move should give different cipher text");
  assert.equal(channel.decrypt(a), MOVE);
});

test("rejects a changed message", () => {
  const msg = channel.encrypt(MOVE);
  const bytes = Buffer.from(msg.data, "base64");
  bytes[0] ^= 1;
  assert.throws(() => channel.decrypt({ ...msg, data: bytes.toString("base64") }), /integrity/);
});

test("rejects a message made with another key", () => {
  const other = createSecureChannel("ff".repeat(32));
  assert.throws(() => channel.decrypt(other.encrypt(MOVE)), /integrity/);
});

test("rejects a bad key", () => {
  assert.throws(() => createSecureChannel("too-short"), /64 hex/);
});
