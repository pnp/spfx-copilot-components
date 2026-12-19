import * as React from 'react';
import { createRoot } from 'react-dom/client';
import AvailabilityApp from '../src/shared/components/AvailabilityApp';
import { DEMO_USER } from '../src/shared/data/mockSeed';

type Mode = 'inline' | 'fullscreen';
type Theme = 'light' | 'dark';
type Focus = 'summary' | 'ev' | 'accessible' | 'compare';

const query = new URLSearchParams(location.search);
const state = {
  mode: (query.get('mode') === 'fullscreen' ? 'fullscreen' : 'inline') as Mode,
  theme: (query.get('theme') === 'dark' ? 'dark' : 'light') as Theme,
  focus: (query.get('focus') || 'summary') as Focus,
  location: query.get('location') || 'London',
  date: query.get('date') || undefined,
  evOnly: query.get('evOnly') === '1',
  accessibleOnly: query.get('accessibleOnly') === '1',
  intent: (['reserve', 'bookings'].indexOf(query.get('intent') || '') >= 0 ? query.get('intent') : 'availability') as 'availability' | 'reserve' | 'bookings',
  bayType: (query.get('bayType') || undefined) as 'ev' | 'accessible' | 'standard' | undefined,
  startTime: query.get('startTime') || undefined,
  endTime: query.get('endTime') || undefined,
  bfocus: (query.get('bfocus') === 'history' ? 'history' : 'upcoming') as 'upcoming' | 'history'
};

const container = document.getElementById('root');
if (!container) throw new Error('Review root is missing.');
document.documentElement.style.colorScheme = state.theme;
// Stand-in for the host follow-up channel so the audit can prove the reminder button sends something.
const followUps: string[] = [];
(window as unknown as { __followUps: string[] }).__followUps = followUps;
// Stand-in for copilotBridge.updateModelContextAsync; ctxFail=1 makes it reject like a failing host.
const contexts: string[] = [];
(window as unknown as { __modelContexts: string[] }).__modelContexts = contexts;
const contextFails: boolean = query.get('ctxFail') === '1';

function render(mode: Mode): void {
  createRoot(container as HTMLElement).render(
    <AvailabilityApp
      key={mode}
      intent={state.intent}
      reservation={{ date: state.date, location: state.location, bayType: state.bayType, startTime: state.startTime, endTime: state.endTime }}
      bookings={{ focus: state.bfocus, date: state.date }}
      properties={{ date: state.date, location: state.location, focus: state.focus, evOnly: state.evOnly || undefined, accessibleOnly: state.accessibleOnly || undefined }}
      user={DEMO_USER}
      theme={state.theme}
      targetDocument={document}
      displayMode={mode}
      onRequestFullscreen={() => { state.mode = 'fullscreen'; location.search = `${location.search}${location.search ? '&' : '?'}mode=fullscreen`; }}
      onSendFollowUp={(text: string) => { followUps.push(text); return Promise.resolve(); }}
      onUpdateModelContext={(model) => { contexts.push(model.summary); return contextFails ? Promise.reject(new Error('bridge unavailable')) : Promise.resolve(); }}
    />
  );
}
render(state.mode);
