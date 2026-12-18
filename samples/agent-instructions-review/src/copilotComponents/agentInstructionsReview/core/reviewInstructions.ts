// Deterministic checks for declarative agent instructions. Each check maps to a
// rule in the Microsoft Learn guidance it links to, so the result is the same
// every time the same text is reviewed.

export type CheckStatus = 'pass' | 'warn' | 'fail';

export type CheckId =
  | 'length'
  | 'purpose'
  | 'structure'
  | 'outputContract'
  | 'fallback'
  | 'namedTools'
  | 'positiveFraming'
  | 'examples'
  | 'instructionsInKnowledge';

export interface ICheckResult {
  id: CheckId;
  status: CheckStatus;
  /** Values substituted into the localized detail text for this check and status. */
  values: string[];
  learnUrl: string;
}

export interface IInstructionStats {
  characters: number;
  words: number;
  headings: number;
  bullets: number;
  numberedSteps: number;
}

export interface IReviewResult {
  checks: ICheckResult[];
  stats: IInstructionStats;
  passCount: number;
}

/** The `instructions` limit in the declarative agent manifest. */
export const MAX_INSTRUCTION_CHARACTERS: number = 8000;
/** Above this share of the limit the length check warns. */
export const LENGTH_WARNING_RATIO: number = 0.9;

const LEARN_INSTRUCTIONS: string =
  'https://learn.microsoft.com/plugins/declarative-agent-instructions';
const LEARN_BEST_PRACTICES: string =
  'https://learn.microsoft.com/plugins/declarative-agent-best-practices';
const LEARN_API_PLUGINS: string =
  'https://learn.microsoft.com/plugins/instructions-api-plugins';

const HEADING: RegExp = /^\s{0,3}#{1,6}\s+\S/;
const BULLET: RegExp = /^\s*[-*+]\s+\S/;
const NUMBERED: RegExp = /^\s*\d+[.)]\s+\S/;

const PURPOSE_HEADING: RegExp = /\b(purpose|role|objective|goal|mission|overview|about)\b/i;
const PURPOSE_SENTENCE: RegExp =
  /\b(you are|you're|your (role|job|purpose|goal)|this agent|the agent (helps|answers|assists)|you help|helps? (users|employees|people|makers|customers))\b/i;

const TONE: RegExp = /\b(tone|friendly|formal|informal|professional|casual|warm|polite|empathetic|neutral)\b/i;
const FORMAT: RegExp = /\b(format|bullets?|bulleted|tables?|numbered list|headings?|json|markdown|paragraphs?|adaptive card)\b/i;
const VERBOSITY: RegExp =
  /\b(concise|brief|briefly|short|succinct|detailed|in depth|verbosity|length)\b|\b\d+\s+(words|sentences|bullets|bullet points|lines|paragraphs)\b/i;

const FALLBACK: RegExp =
  /\b(if (you|the agent) (can't|cannot|can not|don't know|do not know|are unsure|are not sure)|out of scope|outside (of )?(the |your |this )?scope|unable to|if (there (are|is) )?no (results?|answer|match)|if the (tool|action|search|plugin|call) (fails|returns nothing|returns no)|hand ?off|escalate|transfer (the user|to a human)|say (so|that you don't know))\b/i;

const TOOL_TALK: RegExp =
  /\b(action|actions|tool|tools|plugin|plugins|connector|connectors|knowledge source|api|sharepoint|onedrive|code interpreter|web search)\b/i;
const BACKTICK_SPAN: RegExp = /`[^`\n]+`/g;

const NEGATIVE_LINE: RegExp = /^(?:\s*(?:[-*+]|\d+[.)])\s*)?(?:\*\*)?(do not|don't|never|avoid|no )/i;

const EXAMPLE: RegExp =
  /\b(for example|example|examples|e\.g\.|for instance|sample (question|prompt|request))\b|^\s*(\*\*)?user(\*\*)?\s*:/im;

const INSTRUCTIONS_ELSEWHERE: RegExp =
  /\b(follow|read|use|load|apply)\s+(the\s+)?(instructions|rules|guidelines|system prompt)\s+(in|from|stored in|found in|saved in)\b[^\n]{0,120}\b(sharepoint|onedrive|document|file|\.docx|\.pdf|\.txt|https?:\/\/)/i;

/** Splits into trimmed, non-empty lines. */
function contentLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function computeStats(text: string): IInstructionStats {
  const lines = text.split(/\r?\n/);
  const words = text.trim().length === 0 ? 0 : text.trim().split(/\s+/).length;

  return {
    characters: text.length,
    words,
    headings: lines.filter((line) => HEADING.test(line)).length,
    bullets: lines.filter((line) => BULLET.test(line)).length,
    numberedSteps: lines.filter((line) => NUMBERED.test(line)).length
  };
}

function checkLength(text: string): ICheckResult {
  const length = text.length;
  let status: CheckStatus = 'pass';

  if (length > MAX_INSTRUCTION_CHARACTERS) {
    status = 'fail';
  } else if (length > MAX_INSTRUCTION_CHARACTERS * LENGTH_WARNING_RATIO) {
    status = 'warn';
  }

  return {
    id: 'length',
    status,
    values: [length.toLocaleString(), MAX_INSTRUCTION_CHARACTERS.toLocaleString()],
    learnUrl: LEARN_BEST_PRACTICES
  };
}

function checkPurpose(text: string): ICheckResult {
  const lines = contentLines(text);
  const hasPurposeHeading = lines.some((line) => HEADING.test(line) && PURPOSE_HEADING.test(line));
  const opening = lines
    .filter((line) => !HEADING.test(line))
    .slice(0, 3)
    .join(' ');
  const hasPurposeSentence = PURPOSE_SENTENCE.test(opening);

  return {
    id: 'purpose',
    status: hasPurposeHeading || hasPurposeSentence ? 'pass' : 'warn',
    values: [],
    learnUrl: LEARN_INSTRUCTIONS
  };
}

function checkStructure(text: string, stats: IInstructionStats): ICheckResult {
  let status: CheckStatus = 'pass';

  // short instructions read fine without sections
  if (stats.headings === 0 && stats.characters > 600) {
    status = 'warn';
  } else if (stats.headings === 1 && stats.characters > 1500) {
    status = 'warn';
  }

  return {
    id: 'structure',
    status,
    values: [String(stats.headings)],
    learnUrl: LEARN_INSTRUCTIONS
  };
}

/** Values: the missing parts, as keys `tone`, `format`, `verbosity`. */
function checkOutputContract(text: string): ICheckResult {
  const missing: string[] = [];

  if (!TONE.test(text)) {
    missing.push('tone');
  }
  if (!FORMAT.test(text)) {
    missing.push('format');
  }
  if (!VERBOSITY.test(text)) {
    missing.push('verbosity');
  }

  return {
    id: 'outputContract',
    status: missing.length === 0 ? 'pass' : 'warn',
    values: missing,
    learnUrl: LEARN_INSTRUCTIONS
  };
}

function checkFallback(text: string): ICheckResult {
  return {
    id: 'fallback',
    status: FALLBACK.test(text) ? 'pass' : 'warn',
    values: [],
    learnUrl: LEARN_INSTRUCTIONS
  };
}

function checkNamedTools(text: string): ICheckResult {
  const named = text.match(BACKTICK_SPAN) || [];
  const mentionsTools = TOOL_TALK.test(text);

  return {
    id: 'namedTools',
    status: mentionsTools && named.length === 0 ? 'warn' : 'pass',
    values: [String(named.length)],
    learnUrl: LEARN_INSTRUCTIONS
  };
}

function checkPositiveFraming(text: string): ICheckResult {
  const lines = contentLines(text).filter((line) => !HEADING.test(line));
  const negative = lines.filter((line) => NEGATIVE_LINE.test(line)).length;
  const ratio = lines.length === 0 ? 0 : negative / lines.length;

  return {
    id: 'positiveFraming',
    status: negative >= 3 && ratio > 0.4 ? 'warn' : 'pass',
    values: [String(negative), String(lines.length)],
    learnUrl: LEARN_API_PLUGINS
  };
}

function checkExamples(text: string, stats: IInstructionStats): ICheckResult {
  // Learn: simple scenarios need no examples, complex ones work best with several
  const isComplex = stats.numberedSteps >= 3 || stats.headings >= 3;

  return {
    id: 'examples',
    status: isComplex && !EXAMPLE.test(text) ? 'warn' : 'pass',
    values: [],
    learnUrl: LEARN_INSTRUCTIONS
  };
}

function checkInstructionsInKnowledge(text: string): ICheckResult {
  return {
    id: 'instructionsInKnowledge',
    status: INSTRUCTIONS_ELSEWHERE.test(text) ? 'fail' : 'pass',
    values: [],
    learnUrl: LEARN_INSTRUCTIONS
  };
}

export function reviewInstructions(text: string): IReviewResult {
  const normalized = text.replace(/\r\n/g, '\n');
  const stats = computeStats(normalized);

  const checks: ICheckResult[] = [
    checkLength(normalized),
    checkPurpose(normalized),
    checkStructure(normalized, stats),
    checkOutputContract(normalized),
    checkFallback(normalized),
    checkNamedTools(normalized),
    checkPositiveFraming(normalized),
    checkExamples(normalized, stats),
    checkInstructionsInKnowledge(normalized)
  ];

  return {
    checks,
    stats,
    passCount: checks.filter((check) => check.status === 'pass').length
  };
}

const STATUS_ORDER: Record<CheckStatus, number> = { fail: 0, warn: 1, pass: 2 };

/** Fails first, then warnings, then passes; check order is kept within a status. */
export function sortByStatus(checks: ICheckResult[]): ICheckResult[] {
  return checks
    .map((check, index) => ({ check, index }))
    .sort((a, b) => STATUS_ORDER[a.check.status] - STATUS_ORDER[b.check.status] || a.index - b.index)
    .map((entry) => entry.check);
}
