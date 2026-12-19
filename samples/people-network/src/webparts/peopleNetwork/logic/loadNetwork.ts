import { executeGraphBatch, type IBatchRequest } from "./graphBatch";
import { clampPeopleCount } from "./limits";
import { resolveLocation } from "./location";
import { initialsFromName, photoBlobFromBatchItem } from "./photos";
import { parseClock, toIana, zoneName } from "./time";
import {
  ESTIMATED_HOURS,
  type IColleague,
  type IGraphReader,
  type INetwork,
  type IResolvedLocation,
  type IWorkingHours,
  unknownLocation,
  WEEKDAYS
} from "../model";

const USER_SELECT = "id,displayName,mail,userPrincipalName,jobTitle,department,companyName,officeLocation,city,country,state";
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class NetworkAccessError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "NetworkAccessError";
  }
}

interface IRawPerson {
  id: string;
  displayName: string;
  jobTitle: string;
  department: string;
  companyName: string;
  userPrincipalName: string;
  email: string;
  relevance: number;
}

interface IProfile {
  id: string;
  displayName: string;
  mail: string;
  userPrincipalName: string;
  jobTitle: string;
  department: string;
  companyName: string;
  officeLocation: string;
  city: string;
  country: string;
  state: string;
  failed: boolean;
}

interface IScheduleHours {
  iana?: string;
  hours?: IWorkingHours;
  failed: boolean;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function peoplePath(count: number): string {
  const filter = encodeURIComponent("personType/class eq 'Person'");
  const select = encodeURIComponent("id,displayName,jobTitle,department,companyName,userPrincipalName,scoredEmailAddresses,personType");
  return `/me/people?$top=${count}&$filter=${filter}&$select=${select}`;
}

function readPeople(payload: unknown, count: number): IRawPerson[] {
  if (!payload || typeof payload !== "object") {
    return [];
  }
  const value = (payload as { value?: unknown }).value;
  if (!Array.isArray(value)) {
    return [];
  }
  const people: IRawPerson[] = [];
  value.forEach((entry) => {
    if (!entry || typeof entry !== "object") {
      return;
    }
    const record = entry as { [name: string]: unknown };
    const id = text(record.id);
    const userPrincipalName = text(record.userPrincipalName);
    if (!id && !userPrincipalName) {
      return;
    }
    const scored = Array.isArray(record.scoredEmailAddresses) ? record.scoredEmailAddresses : [];
    const first = scored[0] && typeof scored[0] === "object" ? scored[0] as { address?: unknown; relevanceScore?: unknown } : undefined;
    const email = text(first && first.address) || userPrincipalName;
    const relevance = first && typeof first.relevanceScore === "number" ? first.relevanceScore : 0.5;
    people.push({
      id: id || userPrincipalName,
      displayName: text(record.displayName) || email || "Colleague",
      jobTitle: text(record.jobTitle),
      department: text(record.department),
      companyName: text(record.companyName),
      userPrincipalName,
      email,
      relevance: Math.max(0, Math.min(1, relevance))
    });
  });
  return people.slice(0, count);
}

function readMe(payload: unknown): IRawPerson | undefined {
  if (!payload || typeof payload !== "object") {
    return undefined;
  }
  const record = payload as { [name: string]: unknown };
  const id = text(record.id);
  if (!id) {
    return undefined;
  }
  const mail = text(record.mail);
  const userPrincipalName = text(record.userPrincipalName);
  return {
    id,
    displayName: text(record.displayName) || "You",
    jobTitle: text(record.jobTitle) || "You",
    department: text(record.department),
    companyName: text(record.companyName),
    userPrincipalName,
    email: mail || userPrincipalName,
    relevance: 1
  };
}

function profileFromBody(body: unknown, failed: boolean): IProfile {
  const record = body && typeof body === "object" ? body as { [name: string]: unknown } : {};
  return {
    id: text(record.id),
    displayName: text(record.displayName),
    mail: text(record.mail),
    userPrincipalName: text(record.userPrincipalName),
    jobTitle: text(record.jobTitle),
    department: text(record.department),
    companyName: text(record.companyName),
    officeLocation: text(record.officeLocation),
    city: text(record.city),
    country: text(record.country),
    state: text(record.state),
    failed
  };
}

function userKey(person: IRawPerson): string {
  if (GUID.test(person.id)) {
    return person.id;
  }
  return person.userPrincipalName || person.email || person.id;
}

function readScheduleMap(body: unknown): { [email: string]: IScheduleHours } {
  const map: { [email: string]: IScheduleHours } = {};
  if (!body || typeof body !== "object") {
    return map;
  }
  const value = (body as { value?: unknown }).value;
  if (!Array.isArray(value)) {
    return map;
  }
  value.forEach((entry) => {
    if (!entry || typeof entry !== "object") {
      return;
    }
    const record = entry as { scheduleId?: unknown; workingHours?: unknown; error?: unknown };
    const email = text(record.scheduleId).toLowerCase();
    if (!email) {
      return;
    }
    if (record.error) {
      map[email] = { failed: true };
      return;
    }
    const hours = record.workingHours && typeof record.workingHours === "object"
      ? record.workingHours as { daysOfWeek?: unknown; startTime?: unknown; endTime?: unknown; timeZone?: unknown }
      : undefined;
    if (!hours) {
      map[email] = { failed: true };
      return;
    }
    const start = parseClock(text(hours.startTime));
    const end = parseClock(text(hours.endTime));
    const days = Array.isArray(hours.daysOfWeek)
      ? hours.daysOfWeek.map((day) => text(day).toLowerCase()).filter((day) => day.length > 0)
      : WEEKDAYS.slice();
    const iana = toIana(zoneName(hours.timeZone));
    const parsed: IWorkingHours | undefined = start !== undefined && end !== undefined
      ? { startMinutes: start, endMinutes: end, days: days.length > 0 ? days : WEEKDAYS.slice(), estimated: false }
      : undefined;
    map[email] = { iana, hours: parsed, failed: !iana && !parsed };
  });
  return map;
}

function scheduleBody(emails: string[], now: Date): { [name: string]: unknown } {
  const end = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  return {
    schedules: emails,
    startTime: { dateTime: now.toISOString().replace(/\.\d{3}Z$/, ""), timeZone: "UTC" },
    endTime: { dateTime: end.toISOString().replace(/\.\d{3}Z$/, ""), timeZone: "UTC" },
    availabilityViewInterval: 60
  };
}

function applySchedule(person: IColleague, schedule: IScheduleHours | undefined, scheduleFailed: boolean): void {
  if (schedule && schedule.iana) {
    person.iana = schedule.iana;
    person.zoneEstimated = false;
  } else if (person.location.guessedZone) {
    person.iana = person.location.guessedZone;
    person.zoneEstimated = true;
  } else {
    person.iana = "";
    person.zoneEstimated = true;
  }
  if (schedule && schedule.hours) {
    person.hours = schedule.hours;
  } else {
    person.hours = {
      startMinutes: ESTIMATED_HOURS.startMinutes,
      endMinutes: ESTIMATED_HOURS.endMinutes,
      days: ESTIMATED_HOURS.days.slice(),
      estimated: true
    };
  }
  if (scheduleFailed && person.hours) {
    person.hours = { ...person.hours, estimated: person.zoneEstimated || person.hours.estimated };
  }
}

function toColleague(raw: IRawPerson, profile: IProfile | undefined, self: boolean): IColleague {
  const failed = !profile || profile.failed;
  const location: IResolvedLocation = failed && !profile
    ? unknownLocation()
    : resolveLocation({
      city: profile && profile.city,
      country: profile && profile.country,
      state: profile && profile.state,
      officeLocation: profile && profile.officeLocation
    });
  const name = (profile && profile.displayName) || raw.displayName;
  const email = (profile && (profile.mail || profile.userPrincipalName)) || raw.email;
  return {
    id: raw.id,
    name,
    title: (profile && profile.jobTitle) || raw.jobTitle || (self ? "You" : ""),
    department: (profile && profile.department) || raw.department,
    companyName: (profile && profile.companyName) || raw.companyName,
    email,
    initials: initialsFromName(name),
    self,
    avatarUrl: "",
    closeness: raw.relevance,
    location,
    iana: location.guessedZone,
    zoneEstimated: true,
    hours: {
      startMinutes: ESTIMATED_HOURS.startMinutes,
      endMinutes: ESTIMATED_HOURS.endMinutes,
      days: ESTIMATED_HOURS.days.slice(),
      estimated: true
    }
  };
}

export async function loadNetwork(reader: IGraphReader, peopleCount: number, now: Date = new Date()): Promise<INetwork> {
  const count = clampPeopleCount(peopleCount);
  const mePromise = reader.getJson(`/me?$select=${encodeURIComponent(USER_SELECT)}`).catch(() => undefined);
  let peoplePayload: unknown;
  try {
    peoplePayload = await reader.getJson(peoplePath(count));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Microsoft Graph did not return people.";
    throw new NetworkAccessError(message);
  }
  const mePayload = await mePromise;
  const rawPeople = readPeople(peoplePayload, count);
  const me = readMe(mePayload);
  const subjects: Array<{ raw: IRawPerson; self: boolean }> = [];
  if (me) {
    subjects.push({ raw: me, self: true });
  }
  rawPeople.forEach((person) => {
    if (!me || person.id !== me.id) {
      subjects.push({ raw: person, self: false });
    }
  });

  const profileRequests: IBatchRequest[] = subjects.map((subject, index) => ({
    id: `user-${index}`,
    method: "GET",
    url: `/users/${encodeURIComponent(userKey(subject.raw))}?$select=${encodeURIComponent(USER_SELECT)}`
  }));
  const profileResults = profileRequests.length === 0
    ? []
    : await executeGraphBatch((body) => reader.postJson("/$batch", body), profileRequests);

  const profiles = profileResults.map((result) => profileFromBody(result.ok ? result.body : undefined, !result.ok));
  const failures: string[] = [];
  const colleaguesDraft: IColleague[] = [];
  let you: IColleague | undefined;
  subjects.forEach((subject, index) => {
    const profile = profiles[index];
    if (profile && profile.failed) {
      failures.push(subject.raw.id);
    }
    const colleague = toColleague(subject.raw, profile && !profile.failed ? profile : undefined, subject.self);
    if (subject.self) {
      you = colleague;
      if (!colleague.title || colleague.title === colleague.name) {
        colleague.title = "You";
      }
    } else {
      colleaguesDraft.push(colleague);
    }
  });

  const emails = colleaguesDraft.map((person) => person.email).concat(you && you.email ? [you.email] : []).filter((email) => email.length > 0);
  const scheduleRequests: IBatchRequest[] = [];
  for (let start = 0; start < emails.length; start += 20) {
    const slice = emails.slice(start, start + 20);
    scheduleRequests.push({
      id: `sched-${start / 20}`,
      method: "POST",
      url: "/me/calendar/getSchedule",
      headers: { "Content-Type": "application/json" },
      body: scheduleBody(slice, now)
    });
  }

  let scheduleFailed = false;
  const scheduleByEmail: { [email: string]: IScheduleHours } = {};
  if (scheduleRequests.length > 0) {
    try {
      const scheduleResults = await executeGraphBatch((body) => reader.postJson("/$batch", body), scheduleRequests);
      scheduleResults.forEach((result) => {
        if (!result.ok) {
          scheduleFailed = true;
          return;
        }
        const parsed = readScheduleMap(result.body);
        Object.keys(parsed).forEach((email) => {
          scheduleByEmail[email] = parsed[email];
        });
      });
    } catch {
      scheduleFailed = true;
    }
  }

  const apply = (person: IColleague): void => {
    const schedule = person.email ? scheduleByEmail[person.email.toLowerCase()] : undefined;
    applySchedule(person, schedule, scheduleFailed || !!(schedule && schedule.failed));
  };
  colleaguesDraft.forEach(apply);
  if (you) {
    apply(you);
  }

  return {
    you,
    colleagues: colleaguesDraft,
    profileFailures: failures,
    scheduleFailed
  };
}

export async function loadPhotoBlobs(
  reader: IGraphReader,
  people: Array<{ id: string }>
): Promise<{ [id: string]: Blob }> {
  const photos: { [id: string]: Blob } = {};
  if (people.length === 0) {
    return photos;
  }
  const requests: IBatchRequest[] = people.map((person, index) => ({
    id: `photo-${index}`,
    method: "GET",
    url: `/users/${encodeURIComponent(person.id)}/photo/$value`
  }));
  const results = await executeGraphBatch((body) => reader.postJson("/$batch", body), requests);
  const pendingBlob: Array<{ id: string }> = [];
  results.forEach((result, index) => {
    const person = people[index];
    const contentType = result.headers["content-type"];
    const blob = photoBlobFromBatchItem(result.status, result.body, contentType);
    if (blob) {
      photos[person.id] = blob;
      return;
    }
    if (result.status === 200 && reader.getBlob) {
      pendingBlob.push(person);
    }
  });
  for (let index = 0; index < pendingBlob.length; index += 1) {
    const person = pendingBlob[index];
    try {
      const blob = await reader.getBlob!(`/users/${encodeURIComponent(person.id)}/photo/$value`);
      if (blob && blob.size > 0) {
        photos[person.id] = blob;
      }
    } catch {
      // A missing photo falls back to initials.
    }
  }
  return photos;
}
