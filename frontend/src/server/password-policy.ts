export interface PasswordValidationResult {
  valid: boolean;
  message?: string;
}

/**
 * Kebijakan Password BILIK:
 * - Minimal 8 karakter
 * - Minimal 1 huruf kapital
 * - Minimal 1 huruf kecil
 * - Minimal 1 angka
 * - Minimal 1 karakter spesial
 */
export function validatePasswordPolicy(password: string): PasswordValidationResult {
  if (!password || password.length < 8) {
    return { valid: false, message: "Password minimal 8 karakter." };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: "Password harus mengandung minimal satu huruf kapital." };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, message: "Password harus mengandung minimal satu huruf kecil." };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, message: "Password harus mengandung minimal satu angka." };
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return { valid: false, message: "Password harus mengandung minimal satu karakter spesial (misal @, #, !, $)." };
  }
  return { valid: true };
}
