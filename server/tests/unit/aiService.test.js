import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/lib/groqClient.js', () => ({
  chatCompletion: vi.fn(),
}));

const { chatCompletion } = await import('../../src/lib/groqClient.js');
const { explainAnomaly, generateMonthlySummary, suggestCategory } =
  await import('../../src/services/aiService.js');

let warn;

beforeEach(() => {
  chatCompletion.mockReset();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  warn.mockRestore();
});

describe('suggestCategory', () => {
  it('requests JSON and returns the validated suggestion', async () => {
    chatCompletion.mockResolvedValue(
      JSON.stringify({ category: 'Food & Dining', subcategory: 'Restaurant' }),
    );

    await expect(suggestCategory('Lunch at Swiggy')).resolves.toEqual({
      category: 'Food & Dining',
      subcategory: 'Restaurant',
    });

    expect(chatCompletion).toHaveBeenCalledWith(
      expect.objectContaining({
        responseFormat: { type: 'json_object' },
        temperature: 0,
        messages: expect.arrayContaining([
          expect.objectContaining({
            role: 'user',
            content: expect.stringContaining('Lunch at Swiggy'),
          }),
        ]),
      }),
    );
  });

  it('defaults a missing subcategory to null', async () => {
    chatCompletion.mockResolvedValue(JSON.stringify({ category: 'Transport' }));

    await expect(suggestCategory('Metro card')).resolves.toEqual({
      category: 'Transport',
      subcategory: null,
    });
  });

  it('returns null and warns on malformed JSON', async () => {
    chatCompletion.mockResolvedValue('not json');

    await expect(suggestCategory('Lunch')).resolves.toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('suggestCategory failed'),
    );
  });

  it('returns null and warns when the JSON does not match the schema', async () => {
    chatCompletion.mockResolvedValue(JSON.stringify({ name: 'Food' }));

    await expect(suggestCategory('Lunch')).resolves.toBeNull();
    expect(warn).toHaveBeenCalled();
  });

  it('returns null and warns on a transport failure', async () => {
    chatCompletion.mockRejectedValue(new Error('timeout'));

    await expect(suggestCategory('Lunch')).resolves.toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('suggestCategory failed: timeout'),
    );
  });
});

describe('generateMonthlySummary', () => {
  it('returns the trimmed plain-text summary', async () => {
    chatCompletion.mockResolvedValue('  You saved ₹2,000 this month.  ');

    await expect(
      generateMonthlySummary({ totalIncome: 100000, totalExpenses: 80000 }),
    ).resolves.toBe('You saved ₹2,000 this month.');
  });

  it('returns null and warns on any failure', async () => {
    chatCompletion.mockRejectedValue(new Error('network down'));

    await expect(generateMonthlySummary({})).resolves.toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('generateMonthlySummary failed'),
    );
  });
});

describe('explainAnomaly', () => {
  it('returns the trimmed explanation', async () => {
    chatCompletion.mockResolvedValue('  Spending was 3x the usual average.  ');

    await expect(explainAnomaly('Food & Dining', 30000, 10000)).resolves.toBe(
      'Spending was 3x the usual average.',
    );

    expect(chatCompletion).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({
            role: 'user',
            content: expect.stringContaining('Current spend: 30000 paise'),
          }),
        ]),
      }),
    );
  });

  it('returns null and warns rather than throwing', async () => {
    chatCompletion.mockRejectedValue(new Error('bad gateway'));

    await expect(explainAnomaly('Food', 30000, 10000)).resolves.toBeNull();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('explainAnomaly failed'),
    );
  });
});
