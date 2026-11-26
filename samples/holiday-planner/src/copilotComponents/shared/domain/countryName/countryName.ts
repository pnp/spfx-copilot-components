const COUNTRY_ALIASES: Record<string, string> = {
  uk: 'GB', gb: 'GB', 'u.k.': 'GB', 'great britain': 'GB', britain: 'GB', england: 'GB', 'united kingdom': 'GB',
  us: 'US', usa: 'US', 'u.s.': 'US', 'u.s.a.': 'US', america: 'US', 'united states': 'US', 'united states of america': 'US',
  ind: 'IN', india: 'IN'
};
const FALLBACK_NAMES: Record<string, string> = { IN: 'India', GB: 'United Kingdom', US: 'United States' };
const cache = new Map<string, string>();

// Maps aliases and ISO codes (e.g. "USA", "United States of America", "gb") to one display name.
export function normalizeCountry(value: string): string {
  const country = value.trim();
  const cached = cache.get(country);
  if (cached !== undefined) return cached;
  const code = COUNTRY_ALIASES[country.toLowerCase()] || (/^[a-z]{2}$/i.test(country) ? country.toUpperCase() : undefined);
  let name = country;
  if (code) {
    const displayNames = (Intl as typeof Intl & {
      DisplayNames?: new (locales: string[], options: { type: 'region' }) => { of(region: string): string | undefined };
    }).DisplayNames;
    name = FALLBACK_NAMES[code] || (displayNames && new displayNames(['en'], { type: 'region' }).of(code)) || country;
  }
  cache.set(country, name);
  return name;
}

export function isSameCountry(left: string, right: string): boolean {
  return normalizeCountry(left).toLowerCase() === normalizeCountry(right).toLowerCase();
}

// Region scopes use the "Country|Region" format.
export function normalizeScope(scope: string): string {
  const [country, region] = scope.split('|');
  return region ? `${normalizeCountry(country)}|${region.trim()}` : normalizeCountry(country);
}

export function normalizeCountryProperties<T>(properties: T): T {
  if (!properties || typeof properties !== 'object') return properties;
  const { country, regions } = properties as { country?: unknown; regions?: unknown };
  const normalized: Record<string, unknown> = { ...(properties as Record<string, unknown>) };
  if (typeof country === 'string' && country.trim()) normalized.country = normalizeCountry(country);
  if (Array.isArray(regions)) {
    normalized.regions = Array.from(new Set(regions.filter((scope): scope is string => typeof scope === 'string' && !!scope.trim()).map(normalizeScope)));
  }
  return normalized as T;
}
