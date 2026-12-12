// Encrypts and decrypts game moves sent between the app and the server.
//
// The plain text is a sentence such as "player 1 played X in block 5".
//
// AES-256-CBC  : hides the move (a new random 16-byte IV for every message)
// HMAC-SHA256  : proves the message was not changed on the way (encrypt-then-MAC)
//
// Both sides share one secret: MOVE_SECRET_KEY, 64 hex characters (32 bytes).
// Two separate keys are derived from it, one for AES and one for the HMAC.
// The app has the same code in lib/resources/secure_channel.dart.

const crypto = require("crypto");

const ALGORITHM = "aes-256-cbc";
const IV_LENGTH = 16;

function deriveKeys(secretHex) {
  if (!/^[0-9a-fA-F]{64}$/.test(secretHex || "")) {
    throw new Error("MOVE_SECRET_KEY must be 64 hex characters (32 bytes).");
  }
  const secret = Buffer.from(secretHex, "hex");
  const derive = (label) => crypto.createHmac("sha256", secret).update(label).digest();
  return { encKey: derive("aes-key"), macKey: derive("hmac-key") };
}

function createSecureChannel(secretHex) {
  const { encKey, macKey } = deriveKeys(secretHex);

  const mac = (iv, data) =>
    crypto.createHmac("sha256", macKey).update(iv).update(data).digest();

  /** Encrypts a text message. `iv` is only passed in by tests. */
  function encrypt(text, iv = crypto.randomBytes(IV_LENGTH)) {
    const plain = Buffer.from(String(text), "utf8");
    const cipher = crypto.createCipheriv(ALGORITHM, encKey, iv);
    const data = Buffer.concat([cipher.update(plain), cipher.final()]); // PKCS7 padding
    return {
      iv: iv.toString("base64"),
      data: data.toString("base64"),
      mac: mac(iv, data).toString("base64"),
    };
  }

  /** Checks the HMAC, then decrypts. Throws if the message was tampered with. */
  function decrypt(message) {
    if (!message || typeof message !== "object") throw new Error("Not an encrypted message.");
    const iv = Buffer.from(String(message.iv), "base64");
    const data = Buffer.from(String(message.data), "base64");
    const received = Buffer.from(String(message.mac), "base64");
    const expected = mac(iv, data);
    if (
      iv.length !== IV_LENGTH ||
      received.length !== expected.length ||
      !crypto.timingSafeEqual(received, expected)
    ) {
      throw new Error("Message failed the integrity check.");
    }
    const decipher = crypto.createDecipheriv(ALGORITHM, encKey, iv);
    const plain = Buffer.concat([decipher.update(data), decipher.final()]);
    return plain.toString("utf8");
  }

  return { encrypt, decrypt };
}

module.exports = { createSecureChannel };
