/**
 * Phone number normalization utilities for Indian (+91) mobile numbers.
 * Ensures consistent matching between Firebase Phone Auth tokens (E.164 "+91XXXXXXXXXX")
 * and Firestore records (admins, teachers, students).
 */

export function normalizePhone10(input?: string | null): string {
  if (!input) return '';
  const digits = String(input).replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length > 10) {
    // Strip leading country code 91 or 0
    return digits.slice(-10);
  }
  return digits;
}

export function isValidIndianMobile(input?: string | null): boolean {
  const ten = normalizePhone10(input);
  return /^[6-9]\d{9}$/.test(ten);
}

export function toE164IN(input?: string | null): string {
  const ten = normalizePhone10(input);
  if (ten.length === 10) {
    return `+91${ten}`;
  }
  return '';
}

export function formatPhoneDisplay(input?: string | null): string {
  const ten = normalizePhone10(input);
  if (ten.length === 10) {
    return `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`;
  }
  return input || '';
}
