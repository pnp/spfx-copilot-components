import * as React from 'react';
import {
  Button,
  FluentProvider,
  RendererProvider,
  createDOMRenderer,
  makeStyles,
  mergeClasses,
  tokens
} from '@fluentui/react-components';
import { ArrowCounterclockwiseRegular } from '@fluentui/react-icons';

import { Clock } from '../domain/clock';
import { IGiveTimeService } from '../domain/IGiveTimeService';
import { DemoStatus } from '../domain/types';
import { PublishState } from './publisher';
import { Runtime, RuntimeContext, StatusMessage, StatusTone, todayOf, useRuntime, useServiceData } from './runtime';
import { themeFor } from './theme';
import { displayText } from './format';
import Notice from './ui/Notice';

export interface IHostProps {
  theme?: string;
  targetDocument?: Document;
  displayMode: 'inline' | 'fullscreen';
  /** Only supplied when the host advertised fullscreen and the surface is not already fullscreen. Resolves true when granted. */
  onRequestFullscreen?: () => Promise<boolean>;
  /** Asks the host to size the frame to the content, so a filtered, shorter list does not leave blank space. */
  onRequestSize?: (width: number, height: number) => Promise<boolean>;
  publish: (text: string) => void;
  publishState: PublishState;
  retryPublish: () => void;
  service: IGiveTimeService;
  clock: Clock;
}

const DARK_GRADIENT = 'radial-gradient(ellipse at 10% 100%, #9a462d 0%, transparent 58%), radial-gradient(ellipse at 95% 0%, #274a80 0%, transparent 56%), linear-gradient(135deg, #193849, #21172e 58%, #713957)';

const useStyles = makeStyles({
  provider: {
    width: '100%',
    boxSizing: 'border-box',
    minWidth: 0,
    backgroundColor: tokens.colorNeutralBackground1,
    backgroundImage: `radial-gradient(ellipse at 85% 5%, ${tokens.colorBrandBackground2} 0%, transparent 45%)`,
    color: tokens.colorNeutralForeground1,
    fontFamily: '"Segoe UI Variable", "Segoe UI", sans-serif'
  },
  providerDark: { backgroundImage: DARK_GRADIENT },
  root: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, minWidth: 0, padding: tokens.spacingHorizontalM, boxSizing: 'border-box' },
  rootFullscreen: { padding: tokens.spacingHorizontalXL, gap: tokens.spacingVerticalL },
  status: { minHeight: 0 },
  screenReaderStatus: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap'
  },
  banner: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: tokens.spacingHorizontalS,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground2
  }
});

export function DemoReset(): React.ReactElement {
  const rt = useRuntime();
  const reset = async (): Promise<void> => {
    try {
      const r = await rt.service.resetDemo();
      if (r.ok) {
        rt.announce(
          r.data.cleared > 0 ? 'Demo reset: ' + r.data.cleared + (r.data.cleared === 1 ? ' change' : ' changes') + ' cleared.' : 'Demo is already in its starting state. Nothing to reset.',
          'success'
        );
        rt.bump();
      } else rt.announce(r.message, 'error');
    } catch {
      rt.announce('The demo could not be reset. Try again.', 'error');
    }
  };
  return <Button size="small" appearance="subtle" icon={<ArrowCounterclockwiseRegular />} onClick={() => { reset().catch(() => undefined); }}>Reset demo</Button>;
}

function DemoBanner(): React.ReactElement {
  const s = useStyles();
  const rt = useRuntime();
  const status = useServiceData<DemoStatus>(() => rt.service.getDemoStatus(), []);
  const data = status.data;
  return (
    <>
      <div className={s.banner} data-testid="demo-banner">
        <span>{data ? displayText(data.banner) : 'Demo data: all charities, people, places and opportunities are fictional.'}</span>
        <DemoReset />
      </div>
      {data && data.notices.map((n) => (
        <Notice key={n.code} tone="info" testId={'demo-notice-' + n.code}>{n.message}</Notice>
      ))}
    </>
  );
}

function ShellBody(props: { host: IHostProps; children?: React.ReactNode }): React.ReactElement {
  const s = useStyles();
  const { host } = props;
  const [version, setVersion] = React.useState(0);
  const [message, setMessage] = React.useState<StatusMessage | undefined>(undefined);
  const counter = React.useRef(0);
  const seq = React.useRef(0);

  const announce = React.useCallback((text: string, tone: StatusTone = 'info'): void => {
    seq.current += 1;
    setMessage({ id: seq.current, tone, text });
  }, []);
  const bump = React.useCallback(() => setVersion((v) => v + 1), []);
  const newKey = React.useCallback(
    (kind: string, id: string): string => {
      counter.current += 1;
      return kind + ':' + id + ':' + host.clock.now().getTime() + ':' + counter.current;
    },
    [host.clock]
  );

  const requestFullscreen = host.onRequestFullscreen;
  const fullscreen = React.useMemo(() => {
    if (!requestFullscreen) return undefined;
    return (): void => {
      requestFullscreen().then(
        (granted) => {
          if (!granted) announce('The host did not open the full workspace. You can keep working here.', 'error');
        },
        () => announce('The full workspace could not be opened. You can keep working here.', 'error')
      );
    };
  }, [requestFullscreen, announce]);

  const rootRef = React.useRef<HTMLDivElement>(null);
  const requestSize = host.onRequestSize;
  const fullscreenMode = host.displayMode === 'fullscreen';
  React.useEffect(() => {
    const el = rootRef.current;
    const win = el?.ownerDocument.defaultView;
    if (!el || !win || !requestSize || !fullscreenMode || !win.ResizeObserver) return undefined;
    let last = 0;
    let timer: number | undefined;
    const report = (): void => {
      const height = Math.ceil(el.getBoundingClientRect().height);
      if (height < 1 || height === last) return;
      last = height;
      requestSize(win.innerWidth, height).catch(() => undefined);
    };
    const observer = new win.ResizeObserver(() => {
      if (timer !== undefined) win.clearTimeout(timer);
      timer = win.setTimeout(report, 120);
    });
    observer.observe(el);
    report();
    return () => {
      observer.disconnect();
      if (timer !== undefined) win.clearTimeout(timer);
    };
  }, [requestSize, fullscreenMode]);

  const runtime: Runtime = {
    service: host.service,
    clock: host.clock,
    today: todayOf(host.clock),
    displayMode: host.displayMode,
    requestFullscreen: fullscreen,
    version,
    bump,
    announce,
    publish: host.publish,
    newKey
  };

  return (
    <RuntimeContext.Provider value={runtime}>
      <div ref={rootRef} className={mergeClasses(s.root, host.displayMode === 'fullscreen' && s.rootFullscreen)} role="region" aria-label="GiveTime volunteering" data-testid="givetime-root" data-display-mode={host.displayMode}>
        <div className={mergeClasses(s.status, (!message || message.tone === 'info') && s.screenReaderStatus)} role="status" aria-live="polite" data-testid="status-region">
          {message && message.tone === 'info' ? message.text : message ? (
            <Notice
              key={message.id}
              tone={message.tone === 'error' ? 'error' : message.tone === 'success' ? 'success' : 'info'}
              onDismiss={() => setMessage(undefined)}
              dismissLabel="Dismiss status message"
              testId="status-message"
            >
              {message.text}
            </Notice>
          ) : undefined}
        </div>
        {host.publishState.status === 'failed' ? (
          <Notice
            tone="warning"
            testId="publish-failed"
            action={<Button size="small" onClick={host.retryPublish}>Retry</Button>}
          >
            {'Copilot couldn\u2019t be updated with what you\u2019re looking at, so follow-up questions may use older details.'}
          </Notice>
        ) : undefined}
        {props.children}
        <DemoBanner />
      </div>
    </RuntimeContext.Provider>
  );
}

/**
 * Theme and runtime for every surface. The host iframe's document is not always ready at first mount, so the
 * FluentProvider is remounted once after the first commit so its theme styles are inserted reliably.
 */
export default function GiveTimeShell(props: IHostProps & { children?: React.ReactNode }): React.ReactElement {
  const s = useStyles();
  const renderer = React.useMemo(() => createDOMRenderer(props.targetDocument), [props.targetDocument]);
  const [generation, setGeneration] = React.useState(0);
  React.useEffect(() => {
    setGeneration(1);
  }, []);
  // The host never shrinks a fullscreen frame after a filter reduces the content, so the gradient must also cover the leftover frame area.
  React.useEffect(() => {
    const el = props.targetDocument?.documentElement;
    if (!el) return undefined;
    if (props.theme === 'dark') {
      el.style.backgroundColor = '#21172e';
      el.style.backgroundImage = DARK_GRADIENT;
      el.style.backgroundAttachment = 'fixed';
    }
    return () => {
      el.style.backgroundColor = '';
      el.style.backgroundImage = '';
      el.style.backgroundAttachment = '';
    };
  }, [props.targetDocument, props.theme]);
  return (
    <RendererProvider renderer={renderer} targetDocument={props.targetDocument}>
      <FluentProvider key={generation} theme={themeFor(props.theme)} targetDocument={props.targetDocument} className={mergeClasses(s.provider, props.theme === 'dark' && s.providerDark)}>
        <ShellBody host={props}>{props.children}</ShellBody>
      </FluentProvider>
    </RendererProvider>
  );
}
