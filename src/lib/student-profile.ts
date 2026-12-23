export type StudentProfile = {
  username: string;
  email?: string;
  googleName?: string;
  picture?: string;
  createdAt: string;
};

const PROFILE_STORAGE_KEY = "student-os-profile-v1";
const LEGACY_ACCOUNT_STORAGE_KEY = "student-os-account-v1";
const LEGACY_SESSION_STORAGE_KEY = "student-os-session-v1";
const USERNAME_PATTERN = /^[\p{L}\p{M}\p{N}_.-]{3,24}$/u;

export function getUsernameValidationError(username: string): string | null {
  if (!USERNAME_PATTERN.test(username)) {
    return "Use 3–24 letters, numbers, dots, underscores, or hyphens.";
  }
  return null;
}

function isStudentProfile(value: unknown): value is StudentProfile {
  return typeof value === "object"
    && value !== null
    && "username" in value
    && typeof value.username === "string"
    && getUsernameValidationError(value.username) === null
    && "createdAt" in value
    && typeof value.createdAt === "string"
    && (!("email" in value) || typeof value.email === "string")
    && (!("googleName" in value) || typeof value.googleName === "string")
    && (!("picture" in value) || typeof value.picture === "string");
}

function parseStoredJson(value: string, label: string): unknown {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    throw new Error(`Saved ${label} data is invalid. Clear this device's browser storage and try again.`);
  }
}

export function loadStudentProfile(): StudentProfile | null {
  if (typeof window === "undefined") return null;

  const savedProfile = window.localStorage.getItem(PROFILE_STORAGE_KEY);
  if (savedProfile) {
    const parsed = parseStoredJson(savedProfile, "username");
    if (!isStudentProfile(parsed)) {
      throw new Error("Saved username data is invalid. Please choose your username again.");
    }
    return parsed;
  }

  const legacyAccount = window.localStorage.getItem(LEGACY_ACCOUNT_STORAGE_KEY);
  const legacySession = window.localStorage.getItem(LEGACY_SESSION_STORAGE_KEY);
  if (!legacyAccount || !legacySession) return null;

  const parsed = parseStoredJson(legacyAccount, "account");
  if (
    typeof parsed !== "object"
    || parsed === null
    || !("email" in parsed)
    || typeof parsed.email !== "string"
    || parsed.email.toLowerCase() !== legacySession.toLowerCase()
    || !("name" in parsed)
    || typeof parsed.name !== "string"
  ) return null;

  const username = parsed.name
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^\p{L}\p{M}\p{N}_.-]/gu, "")
    .slice(0, 24);
  if (getUsernameValidationError(username)) return null;

  const profile: StudentProfile = {
    username,
    email: parsed.email.toLowerCase(),
    createdAt: "createdAt" in parsed && typeof parsed.createdAt === "string"
      ? parsed.createdAt
      : new Date().toISOString(),
  };
  window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  return profile;
}

export function saveStudentProfile(
  username: string,
  previous: StudentProfile | null,
  googleInfo?: { email: string; name?: string; picture?: string },
): StudentProfile {
  const normalized = username.trim();
  const validationError = getUsernameValidationError(normalized);
  if (validationError) throw new Error(validationError);
  if (typeof window === "undefined") {
    throw new Error("Your username can only be saved in a browser or the Student OS app.");
  }

  const email = googleInfo?.email || previous?.email;
  const googleName = googleInfo?.name || previous?.googleName;
  const picture = googleInfo?.picture || previous?.picture;

  const profile: StudentProfile = {
    username: normalized,
    ...(email ? { email } : {}),
    ...(googleName ? { googleName } : {}),
    ...(picture ? { picture } : {}),
    createdAt: previous?.createdAt || new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    throw new Error("Could not save your username on this device. Check available storage and try again.");
  }
  return profile;
}

export function clearStudentGoogleSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
