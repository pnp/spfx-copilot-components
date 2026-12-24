import { OpportunityView } from '../domain/types';
import { formatShortDate } from '../domain/dates';
import { MIDDOT, displayText } from './format';

export interface DetailRow {
  label: string;
  value: string;
}

const minutesOf = (hhmm: string): number => {
  const parts = hhmm.split(':');
  return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
};

export const durationHours = (v: { start: string; end: string }): number => Math.max(minutesOf(v.end) - minutesOf(v.start), 0) / 60;

/**
 * Deterministic detail text for the detail panel. It is derived only from fields the service returns, so it never
 * invents a specific person, address or accessibility promise the demo data does not hold.
 */
export const detailRows = (v: OpportunityView): DetailRow[] => {
  const hours = durationHours(v);
  const hoursText = Math.round(hours * 10) / 10 + (hours === 1 ? ' hour' : ' hours');
  const bring: string[] = [];
  if (v.format === 'virtual') bring.push('a laptop or tablet with a camera and microphone', 'a steady internet connection');
  else {
    if (v.outdoors) bring.push('weather-appropriate clothing', 'a water bottle');
    if (v.physical) bring.push('sturdy closed-toe shoes');
  }
  const accessibility: string[] = [];
  if (v.format === 'virtual') accessibility.push('Online. Join from any device, no travel needed.');
  else {
    accessibility.push(v.physical ? 'Involves lifting or being on your feet.' : 'No heavy lifting.');
    if (v.outdoors) accessibility.push('Outdoors, so it depends on the weather.');
    accessibility.push('Step-free access is not confirmed in this demo. Ask the coordinator.');
  }
  return [
    { label: 'Role', value: v.summary },
    {
      label: 'Commitment',
      value: 'One session ' + MIDDOT + ' ' + hoursText + ' ' + MIDDOT + ' ' + (v.format === 'virtual' ? 'online' : v.area) + (v.teamFriendly ? ' ' + MIDDOT + ' team-friendly' : '') + (v.individualOnly ? ' ' + MIDDOT + ' individuals only' : '')
    },
    { label: 'Coordinator', value: v.charityName + ' volunteer coordination team' },
    { label: 'Accessibility', value: accessibility.join(' ') },
    {
      label: 'Requirements',
      value: v.eligibility.length === 0 ? 'No special requirements.' : v.eligibility.map((e) => displayText(e.label) + (e.met ? ' (met)' : ' (not met)')).join('; ') + '. No documents are collected here.'
    },
    { label: 'What to bring', value: bring.length > 0 ? 'Bring ' + bring.join(' and ') + '.' : 'Just yourself. Everything else is provided.' },
    {
      label: 'Cancellation',
      value:
        'You can cancel from here. Within 48 hours of the start it is recorded as a late cancellation. Sign-up closes on ' +
        formatShortDate(v.signUpClosesOn) +
        '.'
    }
  ];
};
