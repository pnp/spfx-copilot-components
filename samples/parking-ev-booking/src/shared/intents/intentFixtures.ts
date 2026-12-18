import { resolveDateToken } from '../utils/dateUtils';
import {
  normalizeAvailabilityProperties,
  normalizeBookingsProperties,
  normalizeReservationProperties,
  type INormalizationResult
} from './normalizers';

export type ToolName = 'ShowParkingAvailability' | 'ReserveParkingBay' | 'ShowMyParkingBookings';

export interface IRoutingFixture {
  id: string;
  prompt: string;
  /** "none" means the agent must decline without calling a tool. */
  route: ToolName | 'none';
  mustNotRoute: ToolName[];
  properties: Record<string, string | boolean>;
}

interface IStarter {
  title: string;
  text: string;
  tool: ToolName;
  properties: Record<string, string>;
}

interface ICatalogTool {
  tool: ToolName;
  siblings: ToolName[];
}

// Test support: config files live outside src (rootDir), so they are loaded with require at run time.
function readConfig<T>(file: string): T {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require(`../../../config/${file}`) as T;
}

export function getStarterFixtures(): IRoutingFixture[] {
  const catalog: { tools: ICatalogTool[] } = readConfig('intent-catalog.json');
  return readConfig<{ starters: IStarter[] }>('conversation-starters.json').starters.map((starter: IStarter) => ({
    id: `starter-${starter.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    prompt: starter.text,
    route: starter.tool,
    mustNotRoute: catalog.tools.find((tool: ICatalogTool) => tool.tool === starter.tool)?.siblings ?? [],
    properties: starter.properties
  }));
}

export function getOverlapFixtures(): IRoutingFixture[] {
  return readConfig<{ rows: IRoutingFixture[] }>('routing-matrix.json').rows;
}

/** Replaces date tokens such as {tomorrow} with calendar dates relative to a location-local today. */
export function resolveFixtureProperties(properties: Record<string, string | boolean>, today: string): Record<string, string | boolean> {
  const entries: [string, string | boolean][] = Object.entries(properties).map(
    ([key, value]: [string, string | boolean]): [string, string | boolean] => [key, typeof value === 'string' ? resolveDateToken(value, today) : value]
  );
  return Object.fromEntries(entries);
}

export function normalizeForTool(tool: ToolName, raw: unknown): INormalizationResult<object> {
  switch (tool) {
    case 'ShowParkingAvailability':
      return normalizeAvailabilityProperties(raw);
    case 'ReserveParkingBay':
      return normalizeReservationProperties(raw);
    case 'ShowMyParkingBookings':
      return normalizeBookingsProperties(raw);
  }
}
