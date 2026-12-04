// The color themes on the Account page. "value" matches the server's list
// and the [data-theme="..."] blocks in index.css.
export const THEMES = [
  { value: "default", label: "Default", description: "Purple, green and teal with a gold-to-red accent" },
  { value: "light", label: "Light", description: "Light background with dark text" },
  { value: "dark", label: "Dark", description: "Plain charcoal with white text, no gradients" },
  {
    value: "high-contrast",
    label: "High contrast",
    description: "Black, white and bright yellow for the easiest reading",
  },
  { value: "ocean", label: "Ocean", description: "Deep blue and teal with an aqua-to-violet accent" },
  { value: "coastal", label: "Coastal", description: "Blue and teal with an orange-to-white accent" },
  { value: "orchid", label: "Orchid Night", description: "Black, purple and teal with a pink-to-teal accent" },
  {
    value: "crimson-forest",
    label: "Watermelon",
    description: "Black with deep red and green, and a red-to-green accent",
  },
  { value: "emerald-gold", label: "Emerald Gold", description: "Black and dark green with a gold accent" },
  { value: "silver", label: "Silver Metallic", description: "Black with a shiny silver accent" },
  { value: "gold", label: "Gold Metallic", description: "Black with a shiny gold-to-white accent" },
  { value: "galaxy", label: "Galaxy", description: "Deep space purples and blues with stars" },
  { value: "volt", label: "Voltage", description: "Black with a lime-to-white accent" },
  { value: "bordeaux", label: "Bordeaux", description: "Maroon and grey with cream text and accent" },
  { value: "sunset", label: "Sunset", description: "Purple and red with an orange-to-yellow accent" },
  { value: "cotton-candy", label: "Cotton Candy", description: "Light pink and blue with a pink-to-blue accent" },
  { value: "neon", label: "Neon", description: "Purple and teal with a lime-to-neon-yellow accent" },
  { value: "miami-nights", label: "Miami Nights", description: "Deep violet and magenta with a coral-to-yellow accent" },
  { value: "mint-blossom", label: "Mint Blossom", description: "Light pink, white and mint green" },
  { value: "retro", label: "Retro '70s", description: "Chocolate brown with red, orange, gold and cream stripes" },
  { value: "system", label: "Match My Device", description: "Light or dark, following your phone or computer" },
];

// The plain, easy-to-read themes, shown in their own group at the end of the Account page
export const ACCESSIBLE_THEMES = ["light", "dark", "high-contrast", "system"];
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

// "system" becomes "light" or "dark"; anything unknown becomes "default"
function resolveTheme(choice) {
  if (choice === "system") return lightQuery?.matches ? "light" : "dark";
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