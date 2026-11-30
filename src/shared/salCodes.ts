export const SAL_CODES_MAX_LENGTH = 200;
const SAL_CODE_MAX_LENGTH = 50;

const SAL_CODE_PATTERN = /^[A-Za-z0-9\-_/ ]+$/;

export function splitSalCodes(value: string | null | undefined) {
  const codes: string[] = [];
  const seen = new Set<string>();
  for (const entry of (value ?? "").split(",")) {
    const code = entry.trim();
    const key = code.toUpperCase();
    if (!code || seen.has(key)) continue;
    seen.add(key);
    codes.push(code);
  }
  return codes;
}

export function normalizeSalCodes(value: string | null | undefined) {
  return splitSalCodes(value).join(", ");
}

// A trailing separator marks loaded codes as complete in the entry field.
export function toSalCodeFieldValue(value: string | null | undefined) {
  const codes = splitSalCodes(value);
  return codes.length ? `${codes.join(",")},` : "";
}

export function getSalCodesError(value: string, required = false) {
  const codes = splitSalCodes(value);
  if (!codes.length) return required ? "SAL Code is required" : undefined;
  if (codes.join(", ").length > SAL_CODES_MAX_LENGTH) return `SAL codes must be ${SAL_CODES_MAX_LENGTH} characters or fewer in total`;
  if (codes.some((code) => code.length > SAL_CODE_MAX_LENGTH)) return `Each SAL code must be ${SAL_CODE_MAX_LENGTH} characters or fewer`;
  if (codes.some((code) => !SAL_CODE_PATTERN.test(code))) return "SAL Code contains invalid characters";
  return undefined;
}
