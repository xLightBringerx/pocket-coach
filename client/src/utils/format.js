// Friendly names for the goal values stored in the database
export const GOAL_LABELS = {
  bodybuilding: "Bodybuilding",
  athletic: "Athletic performance",
  lifestyle: "Lifestyle",
  "weight-loss": "Weight loss",
};

export const GOALS = Object.keys(GOAL_LABELS);

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

// 75 -> "$75"
export function formatPrice(amount) {
  return priceFormatter.format(amount);
}

// 60 -> "60 min"
export function formatDuration(minutes) {
  return `${minutes} min`;
}

// "14:00" -> "2:00 pm"
export function formatTime(time) {
  const [hours, minutes] = time.split(":").map(Number);
  const suffix = hours >= 12 ? "pm" : "am";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

// "Jordan Reyes" -> "JR" (used instead of photos)
export function initials(name = "") {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export const ACTIVE_STATUSES = ["pending", "confirmed"];

export const STATUS_LABELS = {
  pending: "Pending",
  confirmed: "Confirmed",
  declined: "Declined",
  cancelled: "Cancelled",
  completed: "Completed",
};

// "2026-11-30" -> "Mon, Nov 30"
export function formatDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

// Today as "YYYY-MM-DD" in the user's own time zone
export function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

// Hours from now until a booking starts (negative once it has started)
export function hoursUntil(date, time) {
  return (new Date(`${date}T${time}`) - Date.now()) / (1000 * 60 * 60);
}

export const EXPERIENCE_OPTIONS = [
  { value: "none", label: "I've never worked out" },
  { value: "beginner", label: "Beginner (under 1 year)" },
  { value: "intermediate", label: "Intermediate (1 to 3 years)" },
  { value: "advanced", label: "Advanced (3+ years)" },
];

export const DIET_OPTIONS = [
  { value: "none", label: "No preference" },
  { value: "vegetarian", label: "Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "keto", label: "Keto" },
  { value: "other", label: "Other" },
];

// "2026-11-12" -> "Thursday"
export function dayNameOf(date) {
  const [year, month, day] = date.split("-").map(Number);
  return DAY_NAMES[new Date(year, month - 1, day).getDay()];
}

// ("2026-11-09", 3) -> "2026-11-12"
export function addDaysTo(date, days) {
  const [year, month, day] = date.split("-").map(Number);
  const result = new Date(year, month - 1, day + days);
  const mm = String(result.getMonth() + 1).padStart(2, "0");
  const dd = String(result.getDate()).padStart(2, "0");
  return `${result.getFullYear()}-${mm}-${dd}`;
}

// Plan days run Monday to Sunday
export const WEEK_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// Sensible starting days for older profiles that only stored "days per week"
const DEFAULT_TRAINING_DAYS = {
  1: ["Monday"],
  2: ["Monday", "Thursday"],
  3: ["Monday", "Wednesday", "Friday"],
  4: ["Monday", "Tuesday", "Thursday", "Friday"],
  5: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
  6: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  7: WEEK_DAYS,
};

export function defaultTrainingDays(daysPerWeek = 3) {
  return DEFAULT_TRAINING_DAYS[daysPerWeek] || DEFAULT_TRAINING_DAYS[3];
}

// ---------- Water ----------
export const ML_PER_OZ = 29.5735;
const ONE_GALLON_ML = 3785; // 128 oz, the highest daily goal

// Same rule as the server: about 35 ml per kg, from 1.5 litres up to 1 US gallon
export function waterTargetMl(weightKg) {
  if (!weightKg) return 2500;
  const ml = Math.round((weightKg * 35) / 50) * 50;
  return Math.min(ONE_GALLON_ML, Math.max(1500, ml));
}

// 1000 ml -> "34 oz" (imperial) or "1000 ml" (metric)
export function formatWater(ml, units = "imperial") {
  return units === "metric" ? `${Math.round(ml)} ml` : `${Math.round(ml / ML_PER_OZ)} oz`;
}

// ---------- Sleep ----------
export const SLEEP_GOAL_HOURS = 8; // a night, same as the server
export const SHORT_NIGHT_HOURS = 6; // under this, the Log page suggests an easier workout

// 7.5 -> "7.5 hours", 1 -> "1 hour"
export function formatSleep(hours) {
  return `${hours} ${hours === 1 ? "hour" : "hours"}`;
}