// The color themes on the Account page. "value" matches the server's list
// and the [data-theme="..."] blocks in index.css.
export const THEMES = [
  { value: "default", label: "PocketCoach", description: "Purple, green and teal with a gold-to-red accent" },
  { value: "light", label: "Light", description: "Light background with dark text" },
  {
    value: "high-contrast",
    label: "High contrast",
    description: "Black, white and bright yellow for the easiest reading",
  },
  { value: "ocean", label: "Ocean", description: "Deep blue and teal with an aqua-to-violet accent" },
  { value: "system", label: "Match my device", description: "Light or dark, following your phone or computer" },
];

const STORAGE_KEY = "theme";
const lightQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;

// The theme saved on this device (used before the user logs in)
export function getSavedTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY) || "default";
  } catch {
    return "default";
  }
}

let currentChoice = getSavedTheme();

// "system" becomes "light" or "default"; anything unknown becomes "default"
function resolveTheme(choice) {
  if (choice === "system") return lightQuery?.matches ? "light" : "default";
  return THEMES.some((theme) => theme.value === choice) ? choice : "default";
}

// Switch the page to a theme and remember it on this device
export function applyTheme(choice) {
  currentChoice = choice;
  document.documentElement.setAttribute("data-theme", resolveTheme(choice));
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // storage blocked: the theme still applies until the page is closed
  }
}

// When following the device, switch as soon as the device changes between light and dark
lightQuery?.addEventListener?.("change", () => {
  if (currentChoice === "system") applyTheme("system");
});