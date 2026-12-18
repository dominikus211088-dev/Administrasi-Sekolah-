// Validation constraints synchronized verbatim with firebase-blueprint.json & firestore.rules

export const VALIDATION_PATTERNS = {
  id: /^[a-zA-Z0-9_-]+$/,
  digits: /^[0-9]+$/,
  nisn: /^[0-9]{10}$/,
  dateStr: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  schoolYear: /^[0-9]{4}\/[0-9]{4}$/,
} as const;

export function trimMax(value: string | undefined, maxLength: number): string {
  if (!value) return '';
  return value.trim().slice(0, maxLength);
}

export function stripEmptyOptional<T extends Record<string, unknown>>(obj: T): T {
  const cleaned = { ...obj };
  for (const key of Object.keys(cleaned)) {
    if (cleaned[key] === undefined || cleaned[key] === '') {
      delete cleaned[key];
    }
  }
  return cleaned;
}

export function validateNisn(nisn: string): string | null {
  const clean = nisn.trim();
  if (!VALIDATION_PATTERNS.nisn.test(clean)) {
    return 'NISN wajib terdiri dari tepat 10 digit angka.';
  }
  return null;
}

export function validateNpsn(npsn: string): string | null {
  const clean = npsn.trim();
  if (clean.length < 8 || clean.length > 12 || !VALIDATION_PATTERNS.digits.test(clean)) {
    return 'NPSN wajib terdiri dari 8 sampai 12 digit angka.';
  }
  return null;
}

export function validateSchoolYear(year: string): string | null {
  const clean = year.trim();
  if (!VALIDATION_PATTERNS.schoolYear.test(clean)) {
    return 'Format Tahun Ajaran wajib YYYY/YYYY (contoh: 2026/2027).';
  }
  return null;
}

export function validateDateStr(dateStr: string): string | null {
  const clean = dateStr.trim();
  if (!VALIDATION_PATTERNS.dateStr.test(clean)) {
    return 'Format tanggal wajib YYYY-MM-DD.';
  }
  return null;
}
