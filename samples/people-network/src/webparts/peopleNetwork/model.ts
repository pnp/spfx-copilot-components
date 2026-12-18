/** Shared shapes for the map, the Graph loader, and the sample network. */

export type ThemeName = "midnight" | "daylight" | "globe";

export interface IWorkingHours {
  startMinutes: number;
  endMinutes: number;
  /** Lowercase English day names, such as monday. */
  days: string[];
  estimated: boolean;
}

export type LocationPrecision = "city" | "state" | "office" | "country" | "none";

export interface IResolvedLocation {
  status: "placed" | "unknown";
  precision: LocationPrecision;
  city: string;
  country: string;
  region: string;
  /** City, state, or country name used to group markers. */
  clusterKey: string;
  lon: number;
  lat: number;
  /** IANA zone inferred from the place. Empty when the place is unknown. */
  guessedZone: string;
}

export interface IPlaceInput {
  city?: string;
  country?: string;
  state?: string;
  officeLocation?: string;
}

export interface IColleague {
  id: string;
  name: string;
  title: string;
  /** Department from /me/people or the user profile. Empty or missing when unknown. */
  department?: string;
  /** Company from /me/people or the user profile. Shown only on the pinned card. */
  companyName?: string;
  email: string;
  initials: string;
  self: boolean;
  /** Sample illustration or a blob URL. Empty until a photo arrives. */
  avatarUrl: string;
  closeness: number;
  location: IResolvedLocation;
  iana: string;
  zoneEstimated: boolean;
  hours: IWorkingHours;
}

export interface INetwork {
  you?: IColleague;
  colleagues: IColleague[];
  /** Directory ids whose profile read failed. They stay on the map or in the unknown bucket. */
  profileFailures: string[];
  scheduleFailed: boolean;
}

export interface IGraphReader {
  getJson(path: string): Promise<unknown>;
  postJson(path: string, body: unknown): Promise<unknown>;
  getBlob?(path: string): Promise<Blob | undefined>;
}

/** Beta Graph reads. Kept apart from IGraphReader, which is v1.0 only. */
export interface IBetaGraphReader {
  getJson(path: string): Promise<unknown>;
}

export const WEEKDAYS: string[] = ["monday", "tuesday", "wednesday", "thursday", "friday"];

export const ESTIMATED_HOURS: IWorkingHours = {
  startMinutes: 9 * 60,
  endMinutes: 17 * 60,
  days: WEEKDAYS.slice(),
  estimated: true
};

export function unknownLocation(): IResolvedLocation {
  return {
    status: "unknown",
    precision: "none",
    city: "",
    country: "",
    region: "",
    clusterKey: "",
    lon: 0,
    lat: 0,
    guessedZone: ""
  };
}

export function placeLabel(person: IColleague): string {
  if (person.location.status !== "placed") {
    return "Location unknown";
  }
  if (person.location.city && person.location.country) {
    return `${person.location.city}, ${person.location.country}`;
  }
  return person.location.city || person.location.country || "Location unknown";
}

export function locationUnknown(people: IColleague[]): IColleague[] {
  return people.filter((person) => person.location.status === "unknown");
}
