import * as React from 'react';

/** Tracks a CSS media query so layout choices (tab size, stacked rows) follow the container width. */
export function useMedia(queryText: string): boolean {
  const query = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(queryText) : undefined;
  const [matches, setMatches] = React.useState<boolean>(!!query && query.matches);
  React.useEffect(() => {
    if (!query) return undefined;
    const update = (): void => setMatches(query.matches);
    update();
    if (query.addEventListener) query.addEventListener('change', update);
    else query.addListener(update);
    return () => {
      if (query.removeEventListener) query.removeEventListener('change', update);
      else query.removeListener(update);
    };
  }, [query]);
  return matches;
}

export const NARROW_QUERY = '(max-width: 479px)';
export const STACKED_LOGS_QUERY = '(max-width: 639px)';
