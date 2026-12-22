import * as React from 'react';

import { RawArguments } from '../domain/normalise';
import GiveTimeSurface, { GiveTimeTool } from './GiveTimeSurface';
import { HostSession } from './hostSession';

export interface ISurfaceHost {
  theme?: string;
  displayMode?: string;
  availableDisplayModes?: ReadonlyArray<string>;
}

/** Builds the surface element for one render. Fullscreen is offered only when the host advertised it. */
export function createSurfaceElement(options: {
  tool: GiveTimeTool;
  properties: RawArguments;
  host: ISurfaceHost;
  targetDocument: Document | undefined;
  session: HostSession;
  requestFullscreen: () => Promise<{ mode: string }>;
  requestSize?: (width: number, height: number) => Promise<boolean>;
}): React.ReactElement {
  const { host, session } = options;
  const isFullscreen = host.displayMode === 'fullscreen';
  const canRequest = !isFullscreen && (host.availableDisplayModes || []).indexOf('fullscreen') >= 0;
  return React.createElement(GiveTimeSurface, {
    tool: options.tool,
    properties: options.properties,
    theme: host.theme,
    targetDocument: options.targetDocument,
    displayMode: isFullscreen ? 'fullscreen' : 'inline',
    onRequestFullscreen: canRequest
      ? async (): Promise<boolean> => (await options.requestFullscreen()).mode === 'fullscreen'
      : undefined,
    onRequestSize: options.requestSize,
    publish: session.publish,
    publishState: session.publishState,
    retryPublish: session.retry,
    service: session.service,
    clock: session.clock
  });
}
