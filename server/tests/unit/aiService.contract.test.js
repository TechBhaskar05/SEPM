import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/lib/groqClient.js', () => ({
  chatCompletion: vi.fn(),
}));

const { chatCompletion } = await import('../../src/lib/groqClient.js');
const { explainAnomaly, generateMonthlySummary, suggestCategory } =
  await import('../../src/services/aiService.js');

/**
 * Contract tests for the AI boundary.
 *
 * Groq transport is mocked, so these exercise aiService's prompt/parse/fallback
 * contract without a network call. Every failure case must resolve to null:
 * callers rely on that to keep core endpoints at their normal status codes.
 */

let warn;

beforeEach(() => {
  chatCompletion.mockReset();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
});

describe('suggestCategory contract', () => {
  it('returns the parsed suggestion on a successful response', async () => {
    chatCompletion.mockResolvedValue(
      JSON.stringify({ category: 'Groceries', subcategory: null }),
    );

    await expect(suggestCategory('Weekly supermarket run')).resolves.toEqual({
      category: 'Groceries',
      subcategory: null,
    });
  });

  it('returns null for a malformed/non-JSON response', async () => {
    chatCompletion.mockResolvedValue('<html>upstream error</html>');

    await expect(suggestCategory('Weekly supermarket run')).resolves.toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('suggestCategory failed'),
    );
  });

  it('returns null instead of throwing on a simulated timeout', async () => {
    chatCompletion.mockRejectedValue(new Error('Groq request timed out'));

    await expect(suggestCategory('Weekly supermarket run')).resolves.toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Groq request timed out'),
    );
  });
});

describe('generateMonthlySummary contract', () => {
  it('returns the summary text on a successful response', async () => {
    chatCompletion.mockResolvedValue('  You saved ₹500 this month.  ');

    await expect(
      generateMonthlySummary({ totalIncome: 100000, totalExpenses: 95000 }),
    ).resolves.toBe('You saved ₹500 this month.');
  });

  it('returns null for a malformed/empty response', async () => {
    chatCompletion.mockResolvedValue('   ');

    await expect(generateMonthlySummary({})).resolves.toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('returns null when the client rejects malformed upstream JSON', async () => {
    chatCompletion.mockRejectedValue(
      new SyntaxError('Unexpected token < in JSON at position 0'),
    );

    await expect(generateMonthlySummary({})).resolves.toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('generateMonthlySummary failed'),
    );
  });

  it('returns null instead of throwing on a simulated timeout', async () => {
    chatCompletion.mockRejectedValue(new Error('Groq request timed out'));

    await expect(generateMonthlySummary({})).resolves.toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('generateMonthlySummary failed'),
    );
  });
});

describe('explainAnomaly contract', () => {
  it('returns the explanation text on a successful response', async () => {
    chatCompletion.mockResolvedValue('  Food spend was 3x the usual.  ');

    await expect(explainAnomaly('Food & Dining', 30000, 10000)).resolves.toBe(
      'Food spend was 3x the usual.',
    );
  });

  it('returns null for a malformed/empty response', async () => {
    chatCompletion.mockResolvedValue('');

    await expect(
      explainAnomaly('Food & Dining', 30000, 10000),
    ).resolves.toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('returns null when the client rejects malformed upstream JSON', async () => {
    chatCompletion.mockRejectedValue(
      new SyntaxError('Unexpected token < in JSON at position 0'),
    );

    await expect(
      explainAnomaly('Food & Dining', 30000, 10000),
    ).resolves.toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('explainAnomaly failed'),
    );
  });

  it('returns null instead of throwing on a simulated timeout', async () => {
    chatCompletion.mockRejectedValue(new Error('Groq request timed out'));

    await expect(
      explainAnomaly('Food & Dining', 30000, 10000),
    ).resolves.toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('explainAnomaly failed'),
    );
  });
});
