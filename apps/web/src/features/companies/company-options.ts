/** Sorted by name, such as "Rwandan Franc (RWF)". */
export function listCurrencies(language: string): { code: string; label: string }[] {
  const names = new Intl.DisplayNames(language, { type: 'currency' });
  return Intl.supportedValuesOf('currency')
    .map((code) => ({ code, label: `${names.of(code) ?? code} (${code})` }))
    .sort((first, second) => first.label.localeCompare(second.label, language));
}

/** Includes `current`, because browsers know some zones by more than one name. */
export function listTimeZones(current: string): string[] {
  return [...new Set([current, ...Intl.supportedValuesOf('timeZone')])].sort();
}

export function browserTimeZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone;
}
