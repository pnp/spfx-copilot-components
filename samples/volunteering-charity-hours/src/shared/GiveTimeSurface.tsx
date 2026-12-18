import * as React from 'react';

import { RawArguments, normaliseFindArguments, normaliseLogArguments, normaliseShowArguments } from '../domain/normalise';
import GiveTimeShell, { IHostProps } from './GiveTimeShell';
import { todayOf, useRuntime } from './runtime';
import { DiscoverInline } from './views/DiscoverViews';
import { LogInline } from './views/HoursViews';
import { MyVolunteeringInline } from './views/MyViews';
import Workspace, { WorkspaceTab } from './Workspace';

export type GiveTimeTool = 'find' | 'show' | 'log';

export interface ISurfaceProps extends IHostProps {
  tool: GiveTimeTool;
  /** The tool arguments exactly as the model supplied them. They are normalised here, with visible notices. */
  properties: RawArguments;
}

function SurfaceBody(props: { tool: GiveTimeTool; properties: RawArguments }): React.ReactElement {
  const runtime = useRuntime();
  const today = todayOf(runtime.clock);
  const find = React.useMemo(() => normaliseFindArguments(props.tool === 'find' ? props.properties : {}, today), [props.tool, props.properties, today]);
  const show = React.useMemo(
    () => normaliseShowArguments(props.tool === 'show' ? props.properties : props.tool === 'log' ? { focus: 'hours' } : {}, today),
    [props.tool, props.properties, today]
  );
  const log = React.useMemo(() => normaliseLogArguments(props.tool === 'log' ? props.properties : {}, today), [props.tool, props.properties, today]);

  if (runtime.displayMode === 'fullscreen') {
    const focus = show.request.focus;
    const initialTab: WorkspaceTab =
      props.tool === 'find' ? 'discover' : props.tool === 'log' ? 'hours' : focus === 'hours' || focus === 'impact' || focus === 'pending' ? 'hours' : 'my';
    return <Workspace initialTab={initialTab} find={find} show={show} log={log} />;
  }
  if (props.tool === 'find') return <DiscoverInline initial={find} />;
  if (props.tool === 'show') return <MyVolunteeringInline initial={show} />;
  return <LogInline initial={log} showInitial={show} />;
}

/** Everything a Copilot component renders. A change to the tool arguments starts the surface afresh. */
export default function GiveTimeSurface(props: ISurfaceProps): React.ReactElement {
  const { tool, properties, ...host } = props;
  return (
    <GiveTimeShell {...host}>
      <SurfaceBody key={tool + JSON.stringify(properties)} tool={tool} properties={properties} />
    </GiveTimeShell>
  );
}
