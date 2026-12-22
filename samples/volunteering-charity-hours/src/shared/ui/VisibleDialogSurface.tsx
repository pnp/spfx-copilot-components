import * as React from 'react';
import { DialogSurface, makeStyles } from '@fluentui/react-components';
import { useRuntime } from '../runtime';

const useStyles = makeStyles({
  surface: {
    overflow: 'hidden',
    borderRadius: '20px 0 0 20px',
    animationName: { from: { opacity: 0, transform: 'translateX(24px)' }, to: { opacity: 1, transform: 'translateX(0)' } },
    animationDuration: '220ms',
    animationTimingFunction: 'ease-out',
    '@media (prefers-reduced-motion: reduce)': { animationName: 'none' }
  },
  body: { display: 'flex', flexDirection: 'column', minHeight: 0, maxHeight: 'inherit' }
});

interface VisibleArea {
  top: number;
  left: number;
  width: number;
  height: number;
}

export default function VisibleDialogSurface(props: {
  open: boolean;
  testId: string;
  label?: string;
  children: React.ReactNode;
}): React.ReactElement {
  const styles = useStyles();
  const inline = useRuntime().displayMode !== 'fullscreen';
  const ref = React.useRef<HTMLDivElement>(null);
  const [area, setArea] = React.useState<VisibleArea | undefined>();

  React.useEffect(() => {
    if (!props.open || !ref.current) return undefined;
    const doc = ref.current.ownerDocument;
    const win = doc.defaultView;
    if (!win) return undefined;
    let timer: number | undefined;
    const update = (next: VisibleArea): void => {
      if (next.width <= 0 || next.height <= 0) return;
      setArea((previous) =>
        previous && previous.top === next.top && previous.left === next.left && previous.width === next.width && previous.height === next.height ? previous : next
      );
    };
    const wholeFrame = (): void => update({ top: 0, left: 0, width: win.innerWidth, height: win.innerHeight });
    // Inline, the frame is small and fixed. Measuring the part of it scrolled into view would shrink the panel as the chat scrolls.
    if (inline || !win.IntersectionObserver) {
      wholeFrame();
      win.addEventListener('resize', wholeFrame);
      return () => win.removeEventListener('resize', wholeFrame);
    }
    // The host may scroll an iframe without firing a scroll event inside it.
    const observer = new win.IntersectionObserver(([entry]) => {
      const rect = entry.intersectionRect;
      update({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
      observer.unobserve(doc.documentElement);
      timer = win.setTimeout(() => observer.observe(doc.documentElement), 150);
    });
    observer.observe(doc.documentElement);
    return () => {
      observer.disconnect();
      if (timer !== undefined) win.clearTimeout(timer);
    };
  }, [props.open, inline]);

  // Left side panel pinned to the part of the host the user can actually see.
  const style: React.CSSProperties | undefined = area
    ? {
        inset: 'auto',
        margin: 0,
        top: area.top,
        left: area.left + area.width - Math.min(440, area.width),
        width: Math.min(440, area.width),
        height: area.height,
        maxHeight: area.height,
        maxWidth: '100%'
      }
    : undefined;

  return (
    <DialogSurface ref={ref} className={styles.surface} style={style} aria-label={props.label} data-testid={props.testId}>
      <div className={styles.body} style={{ height: '100%', maxHeight: area ? Math.max(0, area.height - 48) : undefined }}>
        {props.children}
      </div>
    </DialogSurface>
  );
}
