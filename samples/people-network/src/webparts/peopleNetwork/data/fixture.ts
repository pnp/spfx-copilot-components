import { fixtureAvatars } from "./fixtureAvatars";
import { resolveLocation } from "../logic/location";
import { initialsFromName } from "../logic/photos";
import {
  WEEKDAYS,
  type IColleague,
  type INetwork,
  type IWorkingHours,
  unknownLocation
} from "../model";

interface ISampleRow {
  id: string;
  name: string;
  title: string;
  department?: string;
  companyName?: string;
  city: string;
  country: string;
  iana: string;
  workStart: number;
  workEnd: number;
  closeness: number;
}

const ROWS: ISampleRow[] = [
  { id: "maya-ellison", name: "Maya Ellison", title: "Product designer", department: "Design", companyName: "Northwind", city: "London", country: "United Kingdom", iana: "Europe/London", workStart: 9, workEnd: 17, closeness: 0.92 },
  { id: "owen-blake", name: "Owen Blake", title: "Customer engineer", city: "London", country: "United Kingdom", iana: "Europe/London", workStart: 8, workEnd: 16, closeness: 0.7 },
  { id: "priya-nair", name: "Priya Nair", title: "Program manager", city: "London", country: "United Kingdom", iana: "Europe/London", workStart: 9, workEnd: 17, closeness: 0.84 },
  { id: "lena-vogt", name: "Lena Vogt", title: "UX researcher", department: "Research", companyName: "Northwind", city: "Berlin", country: "Germany", iana: "Europe/Berlin", workStart: 9, workEnd: 17, closeness: 0.6 },
  { id: "jonas-keller", name: "Jonas Keller", title: "Data analyst", city: "Berlin", country: "Germany", iana: "Europe/Berlin", workStart: 8, workEnd: 16, closeness: 0.48 },
  { id: "elena-ruiz", name: "Elena Ruiz", title: "Design lead", department: "Design", companyName: "Northwind", city: "New York", country: "United States", iana: "America/New_York", workStart: 9, workEnd: 17, closeness: 0.8 },
  { id: "marcus-chen", name: "Marcus Chen", title: "Software engineer", department: "Engineering", companyName: "Northwind", city: "New York", country: "United States", iana: "America/New_York", workStart: 10, workEnd: 18, closeness: 0.66 },
  { id: "aisha-rahman", name: "Aisha Rahman", title: "Solutions architect", city: "New York", country: "United States", iana: "America/New_York", workStart: 9, workEnd: 17, closeness: 0.73 },
  { id: "cole-brennan", name: "Cole Brennan", title: "Technical writer", city: "Austin", country: "United States", iana: "America/Chicago", workStart: 9, workEnd: 17, closeness: 0.4 },
  { id: "rafael-costa", name: "Rafael Costa", title: "Account manager", city: "Sao Paulo", country: "Brazil", iana: "America/Sao_Paulo", workStart: 9, workEnd: 18, closeness: 0.5 },
  { id: "amara-otieno", name: "Amara Otieno", title: "Research scientist", city: "Nairobi", country: "Kenya", iana: "Africa/Nairobi", workStart: 8, workEnd: 16, closeness: 0.45 },
  { id: "mei-lin-tan", name: "Mei Lin Tan", title: "Operations lead", city: "Singapore", country: "Singapore", iana: "Asia/Singapore", workStart: 9, workEnd: 18, closeness: 0.62 },
  { id: "hari-desai", name: "Hari Desai", title: "Finance partner", city: "Singapore", country: "Singapore", iana: "Asia/Singapore", workStart: 9, workEnd: 17, closeness: 0.38 },
  { id: "yuki-nakamura", name: "Yuki Nakamura", title: "Platform engineer", city: "Tokyo", country: "Japan", iana: "Asia/Tokyo", workStart: 9, workEnd: 18, closeness: 0.58 },
  { id: "kenji-sato", name: "Kenji Sato", title: "People partner", city: "Tokyo", country: "Japan", iana: "Asia/Tokyo", workStart: 10, workEnd: 19, closeness: 0.34 }
];

function hours(start: number, end: number): IWorkingHours {
  return {
    startMinutes: start * 60,
    endMinutes: end * 60,
    days: WEEKDAYS.slice(),
    estimated: false
  };
}

function colleague(row: ISampleRow): IColleague {
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    department: row.department || "",
    companyName: row.companyName || "",
    email: `${row.id.replace(/-/g, ".")}@example.com`,
    initials: initialsFromName(row.name),
    self: false,
    avatarUrl: fixtureAvatars[row.id] || "",
    closeness: row.closeness,
    location: resolveLocation({ city: row.city, country: row.country }),
    iana: row.iana,
    zoneEstimated: false,
    hours: hours(row.workStart, row.workEnd)
  };
}

export function buildSampleNetwork(): INetwork {
  const you: IColleague = {
    id: "you",
    name: "You",
    title: "Your location",
    department: "",
    companyName: "",
    email: "you@example.com",
    initials: "YO",
    self: true,
    avatarUrl: fixtureAvatars.you || "",
    closeness: 1,
    location: resolveLocation({ city: "Stockholm", country: "Sweden" }),
    iana: "Europe/Stockholm",
    zoneEstimated: false,
    hours: hours(9, 17)
  };
  const unknown: IColleague = {
    id: "noor-hale",
    name: "Noor Hale",
    title: "Research editor",
    department: "Editorial",
    companyName: "",
    email: "noor.hale@example.com",
    initials: "NH",
    self: false,
    avatarUrl: "",
    closeness: 0.2,
    location: unknownLocation(),
    iana: "",
    zoneEstimated: true,
    hours: { ...hours(9, 17), estimated: true }
  };
  return {
    you,
    colleagues: ROWS.map(colleague).concat(unknown),
    profileFailures: [],
    scheduleFailed: false
  };
}
