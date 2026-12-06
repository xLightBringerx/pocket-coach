// Choices for the Body and movement page. They must match server/src/utils/bodyOptions.js.

export const BODY_AREAS = [
  { value: "neck", label: "Neck" },
  { value: "shoulder", label: "Shoulder" },
  { value: "upper-back", label: "Upper back" },
  { value: "lower-back", label: "Lower back" },
  { value: "chest", label: "Chest" },
  { value: "elbow", label: "Elbow" },
  { value: "wrist-hand", label: "Wrist or hand" },
  { value: "hip", label: "Hip" },
  { value: "knee", label: "Knee" },
  { value: "ankle-foot", label: "Ankle or foot" },
  { value: "other", label: "Somewhere else" },
];

export const SIDES = [
  { value: "left", label: "Left" },
  { value: "right", label: "Right" },
  { value: "both", label: "Both sides" },
];

export const INJURY_STATUSES = [
  { value: "current", label: "Current" },
  { value: "recovering", label: "Recovering" },
  { value: "careful", label: "Healed, but still careful" },
  { value: "ongoing", label: "Ongoing (long-term)" },
  { value: "healed", label: "Healed (past injury)" },
];

export const INJURY_WHEN = [
  { value: "under-1-month", label: "In the last month" },
  { value: "1-6-months", label: "1 to 6 months ago" },
  { value: "6-12-months", label: "6 to 12 months ago" },
  { value: "over-1-year", label: "Over a year ago" },
];

export const MOVEMENTS = [
  { value: "overhead", label: "Pressing or reaching overhead" },
  { value: "deep-squat", label: "Deep squats" },
  { value: "bending", label: "Bending forward" },
  { value: "twisting", label: "Twisting" },
  { value: "running", label: "Running" },
  { value: "jumping", label: "Jumping" },
  { value: "gripping", label: "Gripping" },
  { value: "kneeling", label: "Kneeling" },
  { value: "single-leg", label: "Standing on one leg" },
];

export const CLEARED = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "not-sure", label: "Not sure" },
];

export const MOBILITY = [
  { value: "wheelchair", label: "Uses a wheelchair" },
  { value: "cane-walker", label: "Uses a cane or walker" },
  { value: "limb-difference", label: "Limb difference or amputation" },
  { value: "limited-arm", label: "Limited use of an arm" },
  { value: "limited-leg", label: "Limited use of a leg" },
  { value: "balance", label: "Balance difficulties" },
  { value: "floor", label: "Hard to get down to or up from the floor" },
  { value: "low-vision", label: "Low vision or blind" },
  { value: "hearing", label: "Deaf or hard of hearing" },
];

export const SITUATIONS = [
  { value: "pregnant", label: "Pregnant" },
  { value: "postpartum", label: "Postpartum (had a baby in the last year)" },
  { value: "returning", label: "Getting back into exercise after a long break" },
  { value: "older-adult", label: "Older adult focused on balance and fall prevention" },
];

export const PREFERENCES = [
  { value: "low-impact", label: "Low impact only" },
  { value: "no-jumping", label: "No jumping" },
  { value: "no-floor", label: "No floor exercises" },
  { value: "seated-only", label: "Seated only" },
  { value: "standing-only", label: "Standing only" },
  { value: "shorter-sessions", label: "Shorter sessions" },
  { value: "longer-rest", label: "Longer rest between sets" },
];

export const MAX_INJURIES = 10;
export const MAX_TEXT_LENGTH = 300;

// "knee" -> "Knee"
export function labelFor(options, value) {
  return options.find((option) => option.value === value)?.label || value;
}

// A new injury with nothing filled in. The id keeps React (and the server) tracking it while editing.
export function newInjury() {
  const id = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return {
    id,
    area: "",
    side: "",
    status: "current",
    when: "",
    painLevel: "",
    avoids: [],
    cleared: "",
    restrictions: "",
    notes: "",
  };
}