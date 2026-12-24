import * as React from 'react';
import { createRoot } from 'react-dom/client';

import { createFixedClock } from '../src/domain/clock';
import { MockGiveTimeEngine, MockGiveTimeService } from '../src/domain/MockGiveTimeService';
import { OverlayStore } from '../src/domain/overlay';
import { FakeGiveTimeService } from '../src/domain/testing/FakeGiveTimeService.testing';
import { ModelContextPublisher, PublishState } from '../src/shared/publisher';
import GiveTimeSurface, { GiveTimeTool } from '../src/shared/GiveTimeSurface';

interface IReviewState {
  tool: GiveTimeTool;
  mode: 'inline' | 'fullscreen';
  theme: 'light' | 'dark';
  args: Record<string, unknown>;
  offerFullscreen: boolean;
}

declare global {
  interface Window {
    __GT__: {
      publishes: string[];
      render: (patch: Partial<IReviewState>) => void;
      failNextPublish: () => void;
      fake?: FakeGiveTimeService;
    };
  }
}

const query = new URLSearchParams(location.search);
const toolParam = query.get('tool');
let state: IReviewState = {
  tool: toolParam === 'show' || toolParam === 'log' ? toolParam : 'find',
  mode: query.get('mode') === 'fullscreen' ? 'fullscreen' : 'inline',
  theme: query.get('theme') === 'dark' ? 'dark' : 'light',
  args: JSON.parse(query.get('args') || '{}') as Record<string, unknown>,
  offerFullscreen: query.get('noFullscreen') !== '1'
};

// Fixed demo date so every capture shows the same seed. The mock service is the production one.
const clock = createFixedClock('2026-03-10');
const storage = (() => {
  const map = new Map<string, string>();
  return {
    get length(): number { return map.size; },
    clear: () => map.clear(),
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => { map.delete(key); },
    setItem: (key: string, value: string) => { map.set(key, value); }
  } as Storage;
})();
const harnessStore = new OverlayStore(query.get('noStorage') === '1' ? undefined : storage, clock);
const harnessEngine = new MockGiveTimeEngine(harnessStore, clock);
// ?fake=1 wraps the same engine in the test-only fake so captures can inject failures and stale capacity. Never shipped.
const fake = query.get('fake') === '1' ? new FakeGiveTimeService(harnessEngine, harnessStore, clock) : undefined;
const service = fake || new MockGiveTimeService(harnessEngine);
const publishes: string[] = [];
let failNext = false;
let publishState: PublishState = { status: 'idle' };
const publisher = new ModelContextPublisher(
  async (text) => {
    if (failNext) {
      failNext = false;
      throw new Error('Injected bridge failure');
    }
    publishes.push(text);
  },
  (next) => {
    publishState = next;
    render({});
  }
);

const container = document.getElementById('root');
if (!container) throw new Error('Review root is missing.');
const root = createRoot(container);

function render(patch: Partial<IReviewState>): void {
  state = { ...state, ...patch };
  document.documentElement.style.colorScheme = state.theme;
  root.render(
    <GiveTimeSurface
      tool={state.tool}
      properties={state.args}
      theme={state.theme}
      targetDocument={document}
      displayMode={state.mode}
      onRequestFullscreen={
        state.mode === 'inline' && state.offerFullscreen
          ? async () => {
              render({ mode: 'fullscreen' });
              return true;
            }
          : undefined
      }
      publish={(text) => publisher.publish(text)}
      publishState={publishState}
      retryPublish={() => publisher.retry()}
      service={service}
      clock={clock}
    />
  );
}

window.__GT__ = {
  publishes,
  render,
  failNextPublish: () => {
    failNext = true;
  },
  fake
};
render({});
