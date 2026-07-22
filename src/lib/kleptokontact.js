// Shared KleptoKontact helpers (client-side). Handles are stored lowercase without "@".
// The server (checkKleptokontact) is the source of truth for format/reserved/uniqueness;
// these mirror the rules for instant in-field feedback.

export const KLEPTO_REGEX = /^[a-z0-9_]{3,20}$/;

export const RESERVED_HANDLES = new Set([
  "admin", "administrator", "support", "cloudklepto", "klepto", "help", "api",
  "root", "system", "mod", "moderator", "staff", "team", "official", "settings",
  "login", "register", "welcome", "home", "dashboard", "about", "contact",
  "privacy", "terms", "null", "undefined", "me", "you", "all", "new",
]);

export function normalizeHandle(input) {
  if (!input) return "";
  return input.trim().replace(/^@+/, "").toLowerCase();
}

export function isValidFormat(handle) {
  return KLEPTO_REGEX.test(handle);
}

export function isReserved(handle) {
  return RESERVED_HANDLES.has(handle);
}

export function formatDisplay(handle) {
  return handle ? `@${handle}` : "";
}