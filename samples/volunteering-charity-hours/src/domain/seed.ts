import {
  DateOnly,
  FRI,
  SAT,
  SUN,
  THU,
  TUE,
  WED,
  addDays,
  diffDays,
  firstWeekdayOnOrAfter,
  janFirst,
  lastWeekdayBefore,
  nthWeekdayOfNextMonth,
  yearOf
} from './dates';
import { Charity, Commitment, HistoryActivity, HoursLog, Opportunity, Seed, VolunteerProfile } from './types';

export const SEED_SCHEMA_VERSION = 1;

export const CHARITIES: readonly Charity[] = [
  { id: 'CH-01', name: 'Tansy and Thistle Pantry', cause: 'food' },
  { id: 'CH-02', name: 'Kestrelmoor Shoreline Guild', cause: 'environment' },
  { id: 'CH-03', name: 'Fernhollow Mentors', cause: 'mentoring' },
  { id: 'CH-04', name: 'Pennywhistle Rescue Meadow', cause: 'animals' },
  { id: 'CH-05', name: 'Gablewick Commons Society', cause: 'community' },
  { id: 'CH-06', name: 'Larkspur Lantern Care Circle', cause: 'health' },
  { id: 'CH-07', name: 'Inkwell and Orchard Learning', cause: 'education' }
];

const HISTORY_SPAN_DAYS = 40;

const NO_REQUIREMENTS = { adult: false, backgroundCheck: false };

/**
 * Builds the whole demo data set relative to `today` (a local date). The same `today` always yields
 * the same seed. Six opportunities are near-term (rolling) and six are anchored in the next calendar
 * month, so a "next month" window is never empty on any run date.
 */
export const buildSeed = (today: DateOnly): Seed => {
  const year = yearOf(today);
  const startOfYear = janFirst(year);
  // History dates never fall before Jan 1 of the current year, so year-to-date figures hold on every
  // run date. Early in the year the offsets are scaled down proportionally, which keeps the order and a
  // believable spacing; only on Jan 1 itself do they all land on the same day.
  const elapsedDays = diffDays(startOfYear, today);
  const pastDate = (offsetDays: number): DateOnly =>
    addDays(today, -(elapsedDays >= HISTORY_SPAN_DAYS ? offsetDays : Math.floor((offsetDays * elapsedDays) / HISTORY_SPAN_DAYS)));

  const sat1 = firstWeekdayOnOrAfter(addDays(today, 2), SAT);
  const lastSat = lastWeekdayBefore(today, SAT);
  // The second Friday is never earlier than the 8th, so a commitment on it is never within 48 hours.
  const fridayNextMonth = nthWeekdayOfNextMonth(today, FRI, 2);

  const opportunities: Opportunity[] = [
    {
      id: 'OPP-01',
      title: 'Shoreline clean-up',
      summary: 'Collect and sort litter along the shoreline. Gloves and pickers are provided.',
      cause: 'environment',
      charityId: 'CH-02',
      date: sat1,
      start: '09:30',
      end: '12:30',
      area: 'Northbank',
      format: 'inPerson',
      outdoors: true,
      physical: true,
      teamFriendly: true,
      individualOnly: false,
      capacity: 20,
      taken: 14,
      takenIncludesUser: true,
      minimum: 8,
      waitlistOpen: false,
      waitlistOthers: 0,
      requires: NO_REQUIREMENTS,
      signUpClosesOn: sat1,
      organiserCancelled: false
    },
    {
      id: 'OPP-02',
      title: 'Evening food-bank sorting',
      summary: 'Sort and box donated food for weekend collection.',
      cause: 'food',
      charityId: 'CH-01',
      date: nthWeekdayOfNextMonth(today, WED, 1),
      start: '18:00',
      end: '20:00',
      area: 'Millbrook',
      format: 'inPerson',
      outdoors: false,
      physical: false,
      teamFriendly: false,
      individualOnly: false,
      capacity: 12,
      taken: 9,
      takenIncludesUser: false,
      minimum: 6,
      waitlistOpen: false,
      waitlistOthers: 0,
      requires: NO_REQUIREMENTS,
      signUpClosesOn: nthWeekdayOfNextMonth(today, WED, 1),
      organiserCancelled: false
    },
    {
      id: 'OPP-03',
      title: 'Weekend meal-pack',
      summary: 'Pack nutritious meal kits for local families. Places are for individuals.',
      cause: 'food',
      charityId: 'CH-01',
      date: nthWeekdayOfNextMonth(today, SAT, 3),
      start: '10:00',
      end: '14:00',
      area: 'Eastgate',
      format: 'inPerson',
      outdoors: false,
      physical: false,
      teamFriendly: false,
      individualOnly: true,
      capacity: 30,
      taken: 30,
      takenIncludesUser: false,
      minimum: 15,
      waitlistOpen: true,
      waitlistOthers: 2,
      requires: NO_REQUIREMENTS,
      signUpClosesOn: nthWeekdayOfNextMonth(today, SAT, 3),
      organiserCancelled: false
    },
    {
      id: 'OPP-04',
      title: 'Reading buddies',
      summary: 'Read with primary-school children in small groups.',
      cause: 'education',
      charityId: 'CH-07',
      date: firstWeekdayOnOrAfter(addDays(today, 10), THU),
      start: '15:30',
      end: '17:00',
      area: 'Hillcrest',
      format: 'inPerson',
      outdoors: false,
      physical: false,
      teamFriendly: false,
      individualOnly: false,
      capacity: 8,
      taken: 8,
      takenIncludesUser: false,
      minimum: 4,
      waitlistOpen: true,
      waitlistOthers: 2,
      requires: NO_REQUIREMENTS,
      signUpClosesOn: firstWeekdayOnOrAfter(addDays(today, 10), THU),
      organiserCancelled: false
    },
    {
      id: 'OPP-05',
      title: 'Dog-walking morning',
      summary: 'Walk rescue dogs around the riverside paths.',
      cause: 'animals',
      charityId: 'CH-04',
      date: firstWeekdayOnOrAfter(addDays(today, 3), SUN),
      start: '09:00',
      end: '11:00',
      area: 'Riverside',
      format: 'inPerson',
      outdoors: true,
      physical: false,
      teamFriendly: false,
      individualOnly: false,
      capacity: 10,
      taken: 9,
      takenIncludesUser: false,
      minimum: 5,
      waitlistOpen: true,
      waitlistOthers: 0,
      requires: NO_REQUIREMENTS,
      signUpClosesOn: firstWeekdayOnOrAfter(addDays(today, 3), SUN),
      organiserCancelled: false
    },
    {
      id: 'OPP-06',
      title: 'Homework mentoring (online)',
      summary: 'Support students with homework over video. Mentoring training required.',
      cause: 'mentoring',
      charityId: 'CH-03',
      // Always tomorrow evening: the confirmed commitment that makes a late cancellation reachable.
      date: addDays(today, 1),
      start: '17:30',
      end: '19:00',
      area: 'Virtual',
      format: 'virtual',
      outdoors: false,
      physical: false,
      teamFriendly: false,
      individualOnly: false,
      capacity: 12,
      taken: 6,
      takenIncludesUser: true,
      minimum: 4,
      waitlistOpen: false,
      waitlistOthers: 0,
      requires: { adult: false, trainingId: 'mentoring', backgroundCheck: false },
      signUpClosesOn: addDays(today, 1),
      organiserCancelled: false
    },
    {
      id: 'OPP-07',
      title: 'Youth mentoring drop-in',
      summary: 'Drop-in mentoring for young people. Over-18s with a completed check only.',
      cause: 'mentoring',
      charityId: 'CH-03',
      date: nthWeekdayOfNextMonth(today, TUE, 2),
      start: '16:00',
      end: '18:00',
      area: 'Hillcrest',
      format: 'inPerson',
      outdoors: false,
      physical: false,
      teamFriendly: false,
      individualOnly: false,
      capacity: 10,
      taken: 5,
      takenIncludesUser: false,
      minimum: 4,
      waitlistOpen: false,
      waitlistOthers: 0,
      requires: { adult: true, backgroundCheck: true },
      signUpClosesOn: nthWeekdayOfNextMonth(today, TUE, 2),
      organiserCancelled: false
    },
    {
      id: 'OPP-08',
      title: 'Digital-skills coaching (online)',
      summary: 'Coach adults through everyday digital skills over video. Great for teams.',
      cause: 'education',
      charityId: 'CH-07',
      date: fridayNextMonth,
      start: '12:30',
      end: '13:30',
      area: 'Virtual',
      format: 'virtual',
      outdoors: false,
      physical: false,
      teamFriendly: true,
      individualOnly: false,
      capacity: 10,
      taken: 4,
      takenIncludesUser: false,
      minimum: 3,
      waitlistOpen: false,
      waitlistOthers: 0,
      requires: NO_REQUIREMENTS,
      signUpClosesOn: fridayNextMonth,
      organiserCancelled: false
    },
    {
      id: 'OPP-09',
      title: 'Community garden day',
      summary: 'Dig, plant and tidy the shared community garden. More volunteers needed.',
      cause: 'community',
      charityId: 'CH-05',
      date: nthWeekdayOfNextMonth(today, SAT, 2),
      start: '10:00',
      end: '15:00',
      area: 'Riverside',
      format: 'inPerson',
      outdoors: true,
      physical: false,
      teamFriendly: true,
      individualOnly: false,
      capacity: 24,
      taken: 6,
      takenIncludesUser: false,
      minimum: 10,
      waitlistOpen: false,
      waitlistOthers: 0,
      requires: NO_REQUIREMENTS,
      signUpClosesOn: nthWeekdayOfNextMonth(today, SAT, 2),
      organiserCancelled: false
    },
    {
      id: 'OPP-10',
      title: 'Care-home afternoon tea',
      summary: 'Serve afternoon tea and chat with residents.',
      cause: 'health',
      charityId: 'CH-06',
      date: addDays(today, 1),
      start: '14:00',
      end: '16:00',
      area: 'Northbank',
      format: 'inPerson',
      outdoors: false,
      physical: false,
      teamFriendly: false,
      individualOnly: false,
      capacity: 10,
      taken: 7,
      takenIncludesUser: false,
      minimum: 6,
      waitlistOpen: false,
      waitlistOthers: 0,
      requires: NO_REQUIREMENTS,
      // Cut-off is 00:00 today, so sign-up is closed all day regardless of the clock time.
      signUpClosesOn: today,
      organiserCancelled: false
    },
    {
      id: 'OPP-11',
      title: 'Library reading morning',
      summary: 'Read stories aloud at the library. The organiser moved this session to later in the day.',
      cause: 'education',
      charityId: 'CH-07',
      date: fridayNextMonth,
      start: '12:00',
      end: '13:00',
      area: 'Eastgate',
      format: 'inPerson',
      outdoors: false,
      physical: false,
      teamFriendly: false,
      individualOnly: false,
      capacity: 12,
      taken: 11,
      takenIncludesUser: true,
      minimum: 5,
      waitlistOpen: false,
      waitlistOthers: 0,
      requires: NO_REQUIREMENTS,
      signUpClosesOn: fridayNextMonth,
      rescheduledFrom: { date: fridayNextMonth, start: '10:00', end: '11:00' },
      organiserCancelled: false
    },
    {
      id: 'OPP-12',
      title: 'Riverside litter pick',
      summary: 'Pick litter along the riverside path. More volunteers needed.',
      cause: 'environment',
      charityId: 'CH-02',
      date: sat1,
      start: '10:00',
      end: '13:00',
      area: 'Riverside',
      format: 'inPerson',
      outdoors: true,
      physical: false,
      teamFriendly: false,
      individualOnly: false,
      capacity: 15,
      taken: 5,
      takenIncludesUser: false,
      minimum: 6,
      waitlistOpen: false,
      waitlistOthers: 0,
      requires: NO_REQUIREMENTS,
      signUpClosesOn: sat1,
      organiserCancelled: false
    }
  ];

  // Times of the three historic logged activities are back-to-back so they never overlap, even when
  // date clamping places them on the same day early in January.
  const history: HistoryActivity[] = [
    { id: 'HIST-01', title: 'Saturday food-bank shift', charityId: 'CH-01', date: lastSat, start: '09:00', end: '12:00', outcome: 'attended' },
    { id: 'HIST-02', title: 'Tree-planting morning', charityId: 'CH-02', date: addDays(today, 9), start: '09:00', end: '12:00', outcome: 'organiserCancelled' },
    { id: 'HIST-03', title: 'Beach clean', charityId: 'CH-02', date: pastDate(40), start: '16:00', end: '20:00', outcome: 'completed' },
    { id: 'HIST-04', title: 'Mentoring session', charityId: 'CH-03', date: pastDate(28), start: '20:00', end: '23:00', outcome: 'completed' },
    { id: 'HIST-05', title: 'Repair caf\u00e9', charityId: 'CH-05', date: pastDate(21), start: '12:00', end: '16:00', outcome: 'completed' },
    { id: 'HIST-06', title: 'Coaching night', charityId: 'CH-07', date: pastDate(14), start: '18:00', end: '20:00', outcome: 'noShow' },
    { id: 'HIST-07', title: 'Warehouse shift', charityId: 'CH-01', date: pastDate(10), start: '08:00', end: '12:00', outcome: 'lateCancellation' },
    { id: 'HIST-08', title: 'Canal tow-path clean', charityId: 'CH-02', date: year - 1 + '-10-12', start: '09:00', end: '14:00', outcome: 'completed' }
  ];

  const hist = (id: string): HistoryActivity => history.filter((h) => h.id === id)[0];

  const logs: HoursLog[] = [
    { id: 'LOG-01', activityId: 'HIST-03', charityId: 'CH-02', date: hist('HIST-03').date, hours: 4, timeType: 'volunteeringLeave', status: 'verified' },
    { id: 'LOG-02', activityId: 'HIST-04', charityId: 'CH-03', date: hist('HIST-04').date, hours: 3, timeType: 'personalTime', status: 'verified' },
    { id: 'LOG-03', activityId: 'HIST-05', charityId: 'CH-05', date: hist('HIST-05').date, hours: 4, timeType: 'personalTime', status: 'verified' },
    { id: 'LOG-04', charityId: 'CH-05', date: pastDate(20), hours: 2, timeType: 'personalTime', status: 'verified' },
    { id: 'LOG-05', charityId: 'CH-02', date: pastDate(16), hours: 1, timeType: 'personalTime', status: 'verified' },
    { id: 'LOG-06', charityId: 'CH-07', date: pastDate(7), hours: 3, timeType: 'volunteeringLeave', status: 'pendingVerification' },
    {
      id: 'LOG-07',
      charityId: 'CH-01',
      date: pastDate(5),
      hours: 2,
      timeType: 'personalTime',
      status: 'needsInformation',
      verifierNote: 'Please say which charity event this time was for.'
    },
    {
      id: 'LOG-08',
      charityId: 'CH-03',
      date: pastDate(3),
      hours: 1,
      timeType: 'personalTime',
      status: 'rejected',
      verifierNote: "The hours did not match the organiser's attendance record."
    },
    { id: 'LOG-09', activityId: 'HIST-08', charityId: 'CH-02', date: hist('HIST-08').date, hours: 5, timeType: 'personalTime', status: 'verified' }
  ];

  const commitments: Commitment[] = [
    { activityId: 'OPP-06', status: 'confirmed' },
    { activityId: 'OPP-01', status: 'confirmed' },
    { activityId: 'OPP-11', status: 'confirmed' },
    { activityId: 'OPP-04', status: 'waitlisted', waitlistRank: 2 },
    { activityId: 'HIST-02', status: 'organiserCancelled' }
  ];

  const profile: VolunteerProfile = {
    displayName: 'Alex Morgan',
    goalHours: 24,
    allowanceHours: 16,
    over18: true,
    trainings: ['mentoring'],
    backgroundCheckCleared: false
  };

  return {
    seedDate: today,
    charities: CHARITIES.map((c) => ({ ...c })),
    opportunities,
    history,
    profile,
    commitments,
    logs
  };
};
