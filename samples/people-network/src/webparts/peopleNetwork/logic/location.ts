import { CITIES, COUNTRIES, STATES, type ICityRecord, type ICountryRecord, type IStateRecord } from "../data/places";
import { type IPlaceInput, type IResolvedLocation, unknownLocation } from "../model";

export function normalizePlace(value: string | undefined): string {
  if (!value) {
    return "";
  }
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const countryByKey: { [key: string]: ICountryRecord } = {};
COUNTRIES.forEach((country) => {
  countryByKey[normalizePlace(country.name)] = country;
  country.aliases.forEach((alias) => {
    countryByKey[normalizePlace(alias)] = country;
  });
});

function canonicalCountryName(value: string): string {
  const key = normalizePlace(value);
  const found = countryByKey[key];
  return found ? found.name : "";
}

function sameCountry(left: string, right: string): boolean {
  if (!left || !right) {
    return false;
  }
  const a = canonicalCountryName(left) || left;
  const b = canonicalCountryName(right) || right;
  return normalizePlace(a) === normalizePlace(b);
}

function cityNames(city: ICityRecord): string[] {
  return [city.city].concat(city.aliases);
}

function citiesNamed(name: string): ICityRecord[] {
  const key = normalizePlace(name);
  if (!key) {
    return [];
  }
  return CITIES.filter((city) => cityNames(city).some((label) => normalizePlace(label) === key));
}

function pickCity(name: string, country: string): ICityRecord | undefined {
  const matches = citiesNamed(name);
  if (matches.length === 0) {
    return undefined;
  }
  if (country) {
    const narrowed = matches.filter((city) => sameCountry(city.country, country));
    return narrowed.length === 1 ? narrowed[0] : undefined;
  }
  return matches.length === 1 ? matches[0] : undefined;
}

function pickState(name: string, country: string): IStateRecord | undefined {
  const key = normalizePlace(name);
  if (!key) {
    return undefined;
  }
  const matches = STATES.filter((state) => normalizePlace(state.name) === key);
  if (matches.length === 0) {
    return undefined;
  }
  if (country) {
    const narrowed = matches.filter((state) => sameCountry(state.country, country));
    return narrowed.length === 1 ? narrowed[0] : undefined;
  }
  return matches.length === 1 ? matches[0] : undefined;
}

function looksLikeRoom(value: string): boolean {
  const compact = value.replace(/\s+/g, "");
  if (!compact) {
    return true;
  }
  if (/^\d/.test(compact)) {
    return true;
  }
  if (/\/\d/.test(value) || /\\\d/.test(value)) {
    return true;
  }
  if (/^[A-Za-z]{1,4}-?\d{2,}/.test(compact)) {
    return true;
  }
  return false;
}

function officeCity(office: string, country: string): ICityRecord | undefined {
  const cleaned = office.trim();
  if (!cleaned || looksLikeRoom(cleaned)) {
    return undefined;
  }
  const direct = pickCity(cleaned, country);
  if (direct) {
    return direct;
  }
  const tokens = normalizePlace(cleaned).split(" ").filter((token) => token.length >= 4);
  for (let index = 0; index < tokens.length; index += 1) {
    const hit = pickCity(tokens[index], country);
    if (hit) {
      return hit;
    }
  }
  return undefined;
}

function fromCity(city: ICityRecord, precision: IResolvedLocation["precision"]): IResolvedLocation {
  return {
    status: "placed",
    precision,
    city: city.city,
    country: city.country,
    region: city.region,
    clusterKey: city.city,
    lon: city.lon,
    lat: city.lat,
    guessedZone: city.iana
  };
}

function fromState(state: IStateRecord): IResolvedLocation {
  return {
    status: "placed",
    precision: "state",
    city: "",
    country: state.country,
    region: state.region,
    clusterKey: state.name,
    lon: state.lon,
    lat: state.lat,
    guessedZone: state.iana
  };
}

function fromCountry(country: ICountryRecord): IResolvedLocation {
  return {
    status: "placed",
    precision: "country",
    city: "",
    country: country.name,
    region: country.region,
    clusterKey: country.name,
    lon: country.lon,
    lat: country.lat,
    guessedZone: country.iana
  };
}

/**
 * Place a profile. City and country win, then state, then an office name that
 * is a known city. A room code is ignored. Otherwise the country centroid is
 * used. Anything left goes to the Location unknown bucket.
 */
export function resolveLocation(input: IPlaceInput): IResolvedLocation {
  const city = (input.city || "").trim();
  const country = (input.country || "").trim();
  const state = (input.state || "").trim();
  const office = (input.officeLocation || "").trim();

  const cityHit = pickCity(city, country);
  if (cityHit) {
    return fromCity(cityHit, "city");
  }
  const stateHit = pickState(state, country);
  if (stateHit) {
    return fromState(stateHit);
  }
  const officeHit = officeCity(office, country);
  if (officeHit) {
    return fromCity(officeHit, "office");
  }
  const countryKey = normalizePlace(country);
  const countryHit = countryKey ? countryByKey[countryKey] : undefined;
  if (countryHit) {
    return fromCountry(countryHit);
  }
  return unknownLocation();
}
