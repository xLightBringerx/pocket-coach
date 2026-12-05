const TrainerProfile = require("../models/TrainerProfile");
const Service = require("../models/Service");
const AppError = require("../utils/AppError");

// Fields a trainer is allowed to change on their own profile (not "approved")
const EDITABLE_FIELDS = ["bio", "specialties", "yearsExperience", "location", "photoUrl", "availability"];

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/; // 24-hour time like "09:00"
const MAX_BLOCKS = 28; // up to 4 time blocks a day

// Check the weekly hours: real days and times, each block ends after it starts,
// and blocks on the same day don't overlap. Returns them sorted by day and time.
function cleanAvailability(blocks) {
  if (!Array.isArray(blocks)) throw new AppError("Weekly hours must be a list", 400);
  if (blocks.length > MAX_BLOCKS) throw new AppError(`You can add up to ${MAX_BLOCKS} time blocks`, 400);

  const cleaned = blocks.map((block) => ({
    day: Number(block?.day),
    start: String(block?.start || ""),
    end: String(block?.end || ""),
  }));
  for (const block of cleaned) {
    if (!Number.isInteger(block.day) || block.day < 0 || block.day > 6) {
      throw new AppError("Pick a day for every time block", 400);
    }
    if (!TIME_PATTERN.test(block.start) || !TIME_PATTERN.test(block.end)) {
      throw new AppError("Times must look like 09:00", 400);
    }
    if (block.end <= block.start) {
      throw new AppError("Each time block must end after it starts", 400);
    }
  }

  cleaned.sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
  for (let i = 1; i < cleaned.length; i += 1) {
    const previous = cleaned[i - 1];
    if (cleaned[i].day === previous.day && cleaned[i].start < previous.end) {
      throw new AppError("Time blocks on the same day can't overlap", 400);
    }
  }
  return cleaned;
}

function listTrainers({ goal } = {}) {
  const filter = { approved: true };
  if (goal) filter.specialties = goal; // matches if goal is in the specialties array
  return TrainerProfile.find(filter).populate("user", "name photo").sort({ createdAt: -1 });
}

async function getTrainerById(id) {
  const trainer = await TrainerProfile.findOne({ _id: id, approved: true }).populate("user", "name photo");
  if (!trainer) throw new AppError("Trainer not found", 404);

  const services = await Service.find({ trainer: trainer._id, isActive: true }).populate("category", "name");
  return { trainer, services };
}

async function getMyProfile(userId) {
  const profile = await TrainerProfile.findOne({ user: userId });
  if (!profile) throw new AppError("You haven't created a trainer profile yet", 404);
  return profile;
}

// Creates the profile the first time, updates it after that ("upsert")
function upsertMyProfile(userId, data) {
  const updates = {};
  for (const field of EDITABLE_FIELDS) {
    if (data[field] !== undefined) updates[field] = data[field];
  }
  if (updates.availability !== undefined) updates.availability = cleanAvailability(updates.availability);
  return TrainerProfile.findOneAndUpdate(
    { user: userId },
    { $set: updates },
    { returnDocument: "after", upsert: true, runValidators: true }
  );
}

module.exports = { listTrainers, getTrainerById, getMyProfile, upsertMyProfile };