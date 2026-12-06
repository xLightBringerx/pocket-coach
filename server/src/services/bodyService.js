const crypto = require("crypto");
const BodyProfile = require("../models/BodyProfile");
const AppError = require("../utils/AppError");
const { encryptJson, decryptJson } = require("../utils/healthCrypto");
const {
  BODY_AREAS,
  SIDES,
  INJURY_STATUSES,
  INJURY_WHEN,
  MOVEMENTS,
  CLEARED,
  MOBILITY,
  SITUATIONS,
  PREFERENCES,
  MAX_INJURIES,
  MAX_TEXT_LENGTH,
} = require("../utils/bodyOptions");

const blank = (value) => value === undefined || value === null || value === "";
const values = (options) => options.map((option) => option.value);

// An optional single choice: blank -> undefined, otherwise it must be on the list
function cleanChoice(value, options, label) {
  if (blank(value)) return undefined;
  if (!values(options).includes(value)) throw new AppError(`${label} isn't one of the choices`, 400);
  return value;
}

// A list of choices, with duplicates removed and kept in the list's order
function cleanList(list, options, label) {
  if (blank(list)) return [];
  if (!Array.isArray(list) || !list.every((value) => values(options).includes(value))) {
    throw new AppError(`${label} has a choice that isn't on the list`, 400);
  }
  return values(options).filter((value) => list.includes(value));
}

// Optional free text, trimmed and kept short
function cleanText(value, label) {
  if (blank(value)) return "";
  if (typeof value !== "string") throw new AppError(`${label} must be text`, 400);
  const text = value.trim();
  if (text.length > MAX_TEXT_LENGTH) {
    throw new AppError(`${label} can be up to ${MAX_TEXT_LENGTH} characters`, 400);
  }
  return text;
}

function cleanPain(value) {
  if (blank(value)) return undefined;
  const pain = Number(value);
  if (!Number.isInteger(pain) || pain < 0 || pain > 10) {
    throw new AppError("Pain level must be a whole number from 0 to 10", 400);
  }
  return pain;
}

function cleanInjury(raw, number) {
  if (!raw || typeof raw !== "object") throw new AppError(`Injury ${number} is missing its details`, 400);
  const area = cleanChoice(raw.area, BODY_AREAS, `Injury ${number}'s body area`);
  if (!area) throw new AppError(`Pick a body area for injury ${number}`, 400);

  return {
    // Keep the id the app sent if it looks right, so editing doesn't shuffle injuries
    id: typeof raw.id === "string" && /^[a-zA-Z0-9-]{8,40}$/.test(raw.id) ? raw.id : crypto.randomUUID(),
    area,
    side: cleanChoice(raw.side, SIDES, `Injury ${number}'s side`) || "",
    status: cleanChoice(raw.status, INJURY_STATUSES, `Injury ${number}'s status`) || "current",
    when: cleanChoice(raw.when, INJURY_WHEN, `When injury ${number} happened`) || "",
    painLevel: cleanPain(raw.painLevel),
    avoids: cleanList(raw.avoids, MOVEMENTS, `Injury ${number}'s movements`),
    cleared: cleanChoice(raw.cleared, CLEARED, `Injury ${number}'s doctor or PT answer`) || "",
    restrictions: cleanText(raw.restrictions, `Injury ${number}'s restrictions`),
    notes: cleanText(raw.notes, `Injury ${number}'s notes`),
  };
}

// Check everything the app sent. Every part is optional, so "None" is just empty lists.
function cleanBody(body = {}) {
  const injuries = blank(body.injuries) ? [] : body.injuries;
  if (!Array.isArray(injuries)) throw new AppError("Injuries must be a list", 400);
  if (injuries.length > MAX_INJURIES) throw new AppError(`You can add up to ${MAX_INJURIES} injuries`, 400);

  return {
    injuries: injuries.map((injury, index) => cleanInjury(injury, index + 1)),
    mobility: cleanList(body.mobility, MOBILITY, "Mobility and access"),
    situations: cleanList(body.situations, SITUATIONS, "Other situations"),
    preferences: cleanList(body.preferences, PREFERENCES, "Preferences"),
  };
}

// What the app gets back: the decrypted info plus when it was agreed to and last changed
function toPublicBody(doc) {
  if (!doc) return null;
  return { ...decryptJson(doc.data), consentAt: doc.consentAt, updatedAt: doc.updatedAt };
}

async function getMyBody(userId) {
  return toPublicBody(await BodyProfile.findOne({ user: userId }));
}

async function saveMyBody(userId, body = {}) {
  // Health info is only stored with the client's clear permission
  if (body.consent !== true) {
    throw new AppError("Please tick the box to agree before saving this info", 400);
  }
  const cleaned = cleanBody(body);
  const existing = await BodyProfile.findOne({ user: userId });

  const doc = await BodyProfile.findOneAndUpdate(
    { user: userId },
    { $set: { data: encryptJson(cleaned), consentAt: existing?.consentAt || new Date() } },
    { returnDocument: "after", upsert: true, runValidators: true }
  );
  return toPublicBody(doc);
}

// Deletes everything, including the consent. The client can add it again any time.
async function deleteMyBody(userId) {
  await BodyProfile.deleteOne({ user: userId });
}

module.exports = { getMyBody, saveMyBody, deleteMyBody, cleanBody };