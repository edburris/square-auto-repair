/**
 * VIN validation utilities.
 *
 * Every modern VIN (1981+) is 17 characters and carries a check digit
 * (position 9) computed from a weighted sum of the other characters.
 * Validating it locally means we can reject typos/bad scans *before*
 * spending an API call on NHTSA's decoder.
 */

const TRANSLITERATION: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
// I, O, Q are intentionally not used in VINs (too easily confused with 1/0).
const BANNED_CHARS = /[IOQ]/;

const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

export interface VinValidationResult {
  valid: boolean;
  reason?: string;
  normalized: string;
}

export function normalizeVin(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function validateVin(raw: string): VinValidationResult {
  const vin = normalizeVin(raw);

  if (vin.length !== 17) {
    return { valid: false, reason: "VIN must be exactly 17 characters", normalized: vin };
  }
  if (BANNED_CHARS.test(vin)) {
    return { valid: false, reason: "VIN cannot contain I, O, or Q", normalized: vin };
  }
  if (!/^[A-Z0-9]+$/.test(vin)) {
    return { valid: false, reason: "VIN contains invalid characters", normalized: vin };
  }

  // Check-digit validation only applies to North American (1/4/5-leading) VINs.
  // Many non-NA manufacturers don't follow the FMVSS 115 check-digit scheme,
  // so we validate format everywhere but only enforce the checksum for NA VINs.
  const isNorthAmerican = /^[1-5]/.test(vin);
  if (isNorthAmerican) {
    let sum = 0;
    for (let i = 0; i < 17; i++) {
      const ch = vin[i];
      const value = /[0-9]/.test(ch) ? parseInt(ch, 10) : TRANSLITERATION[ch];
      if (value === undefined) {
        return { valid: false, reason: `Unexpected character '${ch}' in VIN`, normalized: vin };
      }
      sum += value * WEIGHTS[i];
    }
    const remainder = sum % 11;
    const expected = remainder === 10 ? "X" : String(remainder);
    if (vin[8] !== expected) {
      return {
        valid: false,
        reason: "Check digit doesn't match — VIN was likely mis-scanned or mistyped",
        normalized: vin,
      };
    }
  }

  return { valid: true, normalized: vin };
}
