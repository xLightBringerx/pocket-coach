const crypto = require("crypto");
const AppError = require("./AppError");

// Health info (injuries, mobility, pregnancy) is encrypted before it's saved, so the
// database only ever holds scrambled text. Only this server, with HEALTH_DATA_KEY, can read it.
// AES-256-GCM also detects if the stored text was changed.
const ALGORITHM = "aes-256-gcm";

function getKey() {
  const key = Buffer.from(process.env.HEALTH_DATA_KEY || "", "base64");
  if (key.length !== 32) {
    throw new AppError("Health info storage isn't set up (missing HEALTH_DATA_KEY)", 500);
  }
  return key;
}

// Any value -> "iv.tag.data" (three base64 parts)
function encryptJson(value) {
  const iv = crypto.randomBytes(12); // new random IV every time
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString("base64")).join(".");
}

// "iv.tag.data" -> the original value
function decryptJson(text) {
  const key = getKey();
  try {
    const [iv, tag, data] = String(text)
      .split(".")
      .map((part) => Buffer.from(part, "base64"));
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    return JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8"));
  } catch (error) {
    console.error("Health info could not be decrypted:", error.message);
    throw new AppError("Your body and movement info couldn't be read. Please contact support.", 500);
  }
}

module.exports = { encryptJson, decryptJson };