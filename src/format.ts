// One number format for the whole UI: thousands separators and exactly two decimals for areas and lengths,
// so the same quantity reads the same in every panel (e.g. "2,000.04 m²").
const fixed2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function formatNumber(value: number): string {
  return fixed2.format(value);
}

export function formatArea(value: number): string {
  return `${fixed2.format(value)} m²`;
}

export function formatLength(value: number): string {
  return `${fixed2.format(value)} m`;
}

export function formatVolume(value: number): string {
  return `${fixed2.format(value)} m³`;
}

export function formatCount(value: number): string {
  return whole.format(value);
}

/** A checklist value with its unit: areas and lengths at two decimals, counts as whole numbers. */
export function formatQuantity(value: number | string, unit: string): string {
  if (typeof value === 'string') return unit && value !== '—' ? `${value} ${unit}` : value;
  if (unit === 'spaces') return `${formatCount(value)} spaces`;
  return unit ? `${fixed2.format(value)} ${unit}` : fixed2.format(value);
}

/** Parse a number displayed by this module (used by tests). */
export function parseDisplayed(text: string): number {
  return Number(text.replace(/,/g, '').replace(/[^\d.-].*$/, ''));
}
