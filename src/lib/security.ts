/**
 * Inventive Queen Security & Validation Utility
 *
 * Centralized security functions for input sanitization, safe redirects,
 * and format validation.
 */

/**
 * Sanitizes generic user text input to neutralize HTML injection, XSS, and control characters.
 */
export function sanitizeText(input: unknown, maxLength: number = 1000): string {
  if (typeof input !== "string") {
    return "";
  }

  // 1. Remove NULL bytes and low ASCII control characters (preserving tab, newline, carriage return)
  let clean = "";
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if ((code >= 32 && code !== 127) || code === 9 || code === 10 || code === 13) {
      clean += input[i];
    }
  }

  // 2. Strip full <script>...</script> and <style>...</style> blocks with content
  clean = clean.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
  clean = clean.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "");

  // 3. Strip all remaining HTML tags
  clean = clean.replace(/<[^>]*>?/gm, "");

  // 4. Neutralize active scripting/protocol injections
  clean = clean.replace(/^(?:javascript|vbscript|data):.*$/gi, "");
  clean = clean.replace(/(?:javascript|vbscript|data):/gi, "");

  // 5. Trim whitespace and enforce length boundary
  return clean.trim().slice(0, maxLength);
}

/**
 * Validates a 10-digit Indian mobile number.
 */
export function validatePhone(phone: unknown): boolean {
  if (typeof phone !== "string") return false;
  const digits = phone.replace(/[^\d]/g, "");
  // Indian mobile numbers typically have 10 digits and start with 6, 7, 8, or 9
  return /^[6-9]\d{9}$/.test(digits.slice(-10));
}

/**
 * Validates a 6-digit Indian PIN code.
 */
export function validatePincode(pincode: unknown): boolean {
  if (typeof pincode !== "string") return false;
  const clean = pincode.replace(/[^\d]/g, "");
  return /^[1-9]\d{5}$/.test(clean);
}

/**
 * Validates that a redirect URL is strictly an internal, relative path.
 * Prevents Open Redirect phishing attacks (e.g., /login?redirect=https://attacker.com).
 */
function internalPath(input: unknown): string | null {
  if (typeof input !== "string" || !input.startsWith("/") || /[\p{Cc}\\]/u.test(input)) return null;
  try {
    const base = "https://shop.invalid";
    const parsed = new URL(input, base);
    const path = decodeURIComponent(parsed.pathname);
    if (
      parsed.origin !== base ||
      input.startsWith("//") ||
      path.startsWith("//") ||
      /[\p{Cc}\\]/u.test(path) ||
      /^\/login\/?$/i.test(path)
    )
      return null;
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return null;
  }
}

export function getSafeRedirectUrl(url: unknown, defaultUrl = "/checkout"): string {
  return internalPath(url) ?? internalPath(defaultUrl) ?? "/checkout";
}

/**
 * Validates the shop password requirements:
 * - At least 8 characters
 * - At least 1 uppercase letter
 * - At least 1 lowercase letter
 * - At least 1 numeric digit
 * - At least 1 special character
 */
export function validatePasswordStrength(password: unknown): {
  isValid: boolean;
  message?: string;
} {
  if (typeof password !== "string" || !password) {
    return { isValid: false, message: "Password is required." };
  }

  if (password.length < 8) {
    return { isValid: false, message: "Password must be at least 8 characters long." };
  }

  if (password.length > 128) {
    return { isValid: false, message: "Password cannot exceed 128 characters." };
  }

  if (!/[a-z]/.test(password)) {
    return {
      isValid: false,
      message: "Password must contain at least one lowercase letter (a-z).",
    };
  }

  if (!/[A-Z]/.test(password)) {
    return {
      isValid: false,
      message: "Password must contain at least one uppercase letter (A-Z).",
    };
  }

  if (!/\d/.test(password)) {
    return { isValid: false, message: "Password must contain at least one number (0-9)." };
  }

  if (!/[[\]!@#$%^&*()_+\-={};':"\\|,.<>/?~`]/.test(password)) {
    return {
      isValid: false,
      message: "Password must contain at least one special character (e.g. !@#$%^&*).",
    };
  }

  return { isValid: true };
}
