const isControl = (code: number): boolean =>
  code < 0x20 || (code >= 0x7f && code <= 0x9f) || code === 0x2028 || code === 0x2029;

const isLoneSurrogateUnit = (unit: string): boolean => {
  if (unit.length !== 1) return false;
  const code = unit.charCodeAt(0);
  return code >= 0xd800 && code <= 0xdfff;
};

/** Replaces control characters and newlines with spaces, repairs lone surrogates, collapses whitespace. */
export const cleanText = (text: string): string =>
  Array.from(text)
    .map((ch) => (isLoneSurrogateUnit(ch) ? '\ufffd' : isControl(ch.charCodeAt(0)) ? ' ' : ch))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

export const isLoneSurrogate = isLoneSurrogateUnit;
