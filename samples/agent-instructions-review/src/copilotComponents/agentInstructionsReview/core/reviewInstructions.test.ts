import {
  MAX_INSTRUCTION_CHARACTERS,
  computeStats,
  reviewInstructions,
  sortByStatus,
  type CheckId,
  type CheckStatus,
  type IReviewResult
} from './reviewInstructions';
import { STRONG_SAMPLE_INSTRUCTIONS, WEAK_SAMPLE_INSTRUCTIONS } from './sampleInstructions';

function statusOf(result: IReviewResult, id: CheckId): CheckStatus {
  const check = result.checks.find((candidate) => candidate.id === id);
  if (!check) {
    throw new Error(`missing check ${id}`);
  }
  return check.status;
}

describe('reviewInstructions', () => {
  it('passes every check on the strong sample', () => {
    const result = reviewInstructions(STRONG_SAMPLE_INSTRUCTIONS);

    expect(result.checks.filter((check) => check.status !== 'pass')).toEqual([]);
    expect(result.passCount).toBe(result.checks.length);
  });

  it('flags the weak sample where the guidance says it falls short', () => {
    const result = reviewInstructions(WEAK_SAMPLE_INSTRUCTIONS);

    expect(statusOf(result, 'instructionsInKnowledge')).toBe('fail');
    expect(statusOf(result, 'positiveFraming')).toBe('warn');
    expect(statusOf(result, 'namedTools')).toBe('warn');
    expect(statusOf(result, 'outputContract')).toBe('warn');
    expect(statusOf(result, 'fallback')).toBe('warn');
    expect(statusOf(result, 'length')).toBe('pass');
  });

  it('fails instructions over the manifest limit and warns close to it', () => {
    expect(statusOf(reviewInstructions('a'.repeat(MAX_INSTRUCTION_CHARACTERS + 1)), 'length')).toBe('fail');
    expect(statusOf(reviewInstructions('a'.repeat(MAX_INSTRUCTION_CHARACTERS - 100)), 'length')).toBe('warn');
    expect(statusOf(reviewInstructions('a'.repeat(MAX_INSTRUCTION_CHARACTERS)), 'length')).toBe('warn');
  });

  it('lists which parts of the output contract are missing', () => {
    const result = reviewInstructions('You are a helpful agent. Use a professional tone.');
    const check = result.checks.find((candidate) => candidate.id === 'outputContract');

    expect(check?.values).toEqual(['format', 'verbosity']);
  });

  it('accepts a purpose heading or an opening purpose sentence', () => {
    expect(statusOf(reviewInstructions('## Role\nAnswer HR questions.'), 'purpose')).toBe('pass');
    expect(statusOf(reviewInstructions('This agent helps managers approve leave.'), 'purpose')).toBe('pass');
    expect(statusOf(reviewInstructions('Answer HR questions.'), 'purpose')).toBe('warn');
  });

  it('does not ask short instructions for headings or examples', () => {
    const result = reviewInstructions('You help employees find the cafeteria menu. Keep answers short.');

    expect(statusOf(result, 'structure')).toBe('pass');
    expect(statusOf(result, 'examples')).toBe('pass');
  });

  it('does not count a single negative line as negative framing', () => {
    const text = 'You help with expenses.\nUse `Expenses` to look up claims.\nNever approve a claim.';

    expect(statusOf(reviewInstructions(text), 'positiveFraming')).toBe('pass');
  });
});

describe('computeStats', () => {
  it('counts headings, bullets and numbered steps', () => {
    expect(computeStats('# A\n- one\n- two\n1. first\n2) second\ntext')).toEqual({
      characters: 39,
      words: 11,
      headings: 1,
      bullets: 2,
      numberedSteps: 2
    });
  });
});

describe('sortByStatus', () => {
  it('puts fails first, then warnings, and keeps the original order within a status', () => {
    const sorted = sortByStatus(reviewInstructions(WEAK_SAMPLE_INSTRUCTIONS).checks);
    const statuses = sorted.map((check) => check.status);

    expect(statuses.indexOf('fail')).toBe(0);
    expect(statuses.lastIndexOf('warn')).toBeLessThan(statuses.indexOf('pass'));
  });
});
