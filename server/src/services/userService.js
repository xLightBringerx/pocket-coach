const AppError = require("../utils/AppError");
const { feetInchesToCm, lbsToKg } = require("../utils/units");
const { WEEK_DAYS, THEMES } = require("../utils/constants");

const REQUIRED_FIELDS = ["age", "experience", "goal"];

// Check the chosen training days and put them in Monday-to-Sunday order
function cleanTrainingDays(days) {
  if (!Array.isArray(days) || days.length === 0) {
    throw new AppError("Pick at least one training day, or let your coach pick", 400);
  }
  if (!days.every((day) => WEEK_DAYS.includes(day))) {
    throw new AppError("Training days must be days of the week", 400);
  }
  return WEEK_DAYS.filter((day) => days.includes(day)); // also removes duplicates
}

// "Let my coach pick": the number of days is optional (blank = the coach decides)
function coachDaysPerWeek(value) {
  if (value === undefined || value === null || value === "") return undefined;
  const days = Number(value);
  if (!Number.isInteger(days) || days < 1 || days > 7) {
    throw new AppError("Days per week must be from 1 to 7", 400);
  }
  return days;
}

async function updateMyProfile(user, body) {
  for (const field of REQUIRED_FIELDS) {
    if (body[field] === undefined || body[field] === "") {
      throw new AppError(`${field} is required`, 400);
    }
  }

  // Height and weight are required: the coach needs them for the workouts and diet
  const units = body.units === "metric" ? "metric" : "imperial";
  const missing = (value) => value === undefined || value === null || value === "";
  const needed = units === "imperial" ? ["heightFt", "weightLbs"] : ["heightCm", "weightKg"];
  if (needed.some((field) => missing(body[field]))) {
    throw new AppError("Height and weight are required", 400);
  }

  // Always store cm and kg, whichever units the user typed
  let heightCm;
  let weightKg;
  if (units === "imperial") {
    heightCm = feetInchesToCm(Number(body.heightFt), Number(body.heightIn) || 0);
    weightKg = lbsToKg(Number(body.weightLbs));
  } else {
    heightCm = Number(body.heightCm);
    weightKg = Number(body.weightKg);
  }
  if ([body.age, heightCm, weightKg].some((value) => Number.isNaN(Number(value)))) {
    throw new AppError("Please enter numbers only", 400);
  }

  // Either the client picks their days, or the coach does
  const coachPicksDays = body.coachPicksDays === true;
  const trainingDays = coachPicksDays ? [] : cleanTrainingDays(body.trainingDays);
  const daysPerWeek = coachPicksDays ? coachDaysPerWeek(body.daysPerWeek) : trainingDays.length;

  user.profile = {
    age: Number(body.age),
    heightCm,
    weightKg,
    experience: body.experience,
    goal: body.goal,
    daysPerWeek,
    trainingDays,
    coachPicksDays,
    dietPref: body.dietPref || "none",
    units,
  };
  user.onboardingComplete = true;
  await user.save(); // runs the min/max/enum checks from the User model
  return user;
}

// Only small JPG, PNG or WebP images sent as data URLs
const PHOTO_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_PHOTO_LENGTH = 300000; // about 220 KB of image data

async function updateMyPhoto(user, photo) {
  if (typeof photo !== "string" || !PHOTO_PATTERN.test(photo)) {
    throw new AppError("Photo must be a JPG, PNG or WebP image", 400);
  }
  if (photo.length > MAX_PHOTO_LENGTH) {
    throw new AppError("That photo is too large. Please choose a smaller image.", 400);
  }
  user.photo = photo;
  await user.save();
  return user;
}

async function removeMyPhoto(user) {
  user.photo = "";
  await user.save();
  return user;
}

// Any logged-in user can pick one of the preset color themes
async function updateMyTheme(user, theme) {
  if (!THEMES.includes(theme)) {
    throw new AppError("Please pick one of the listed themes", 400);
  }
  user.theme = theme;
  await user.save();
  return user;
}

module.exports = { updateMyProfile, updateMyPhoto, removeMyPhoto, updateMyTheme };