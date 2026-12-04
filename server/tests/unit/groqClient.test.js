import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GroqClientError, chatCompletion } from '../../src/lib/groqClient.js';

/**
 * Transport only: fetch is mocked, so these tests never touch the network.
 */

const originalApiKey = process.env.GROQ_API_KEY;
const originalFetch = globalThis.fetch;

function mockResponse({ ok = true, status = 200, json, text = '' } = {}) {
  return {
    ok,
    status,
    json: vi.fn().mockResolvedValue(json),
    text: vi.fn().mockResolvedValue(text),
  };
}

beforeEach(() => {
  delete process.env.GROQ_API_KEY;
  globalThis.fetch = vi.fn();
});

afterEach(() => {
  vi.useRealTimers();
  if (originalApiKey === undefined) delete process.env.GROQ_API_KEY;
  else process.env.GROQ_API_KEY = originalApiKey;
  globalThis.fetch = originalFetch;
});

describe('chatCompletion', () => {
  it('sends the auth header and returns the assistant content', async () => {
    process.env.GROQ_API_KEY = 'test-key';
    globalThis.fetch.mockResolvedValue(
      mockResponse({
        json: { choices: [{ message: { content: 'hello' } }] },
      }),
    );

    const content = await chatCompletion({
      messages: [{ role: 'user', content: 'hi' }],
      model: 'test-model',
      maxTokens: 42,
      responseFormat: { type: 'json_object' },
    });

    expect(content).toBe('hello');
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://api.groq.com/openai/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer test-key',
          'Content-Type': 'application/json',
        }),
        signal: expect.any(AbortSignal),
      }),
    );

    const body = JSON.parse(globalThis.fetch.mock.calls[0][1].body);
    expect(body).toMatchObject({
      model: 'test-model',
      max_tokens: 42,
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: 'hi' }],
    });
  });

  it('throws a GroqClientError without calling fetch when no key is configured', async () => {
    await expect(
      chatCompletion({ messages: [{ role: 'user', content: 'hi' }] }),
    ).rejects.toMatchObject({
      name: 'GroqClientError',
      message: 'GROQ_API_KEY is not configured',
    });

    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('maps a non-2xx response to a GroqClientError with its status', async () => {
    process.env.GROQ_API_KEY = 'test-key';
    globalThis.fetch.mockResolvedValue(
      mockResponse({ ok: false, status: 429, text: 'rate limited' }),
    );

    await expect(
      chatCompletion({ messages: [{ role: 'user', content: 'hi' }] }),
    ).rejects.toMatchObject({
      name: 'GroqClientError',
      status: 429,
    });
  });

  it('redacts the API key if an upstream error body echoes it', async () => {
    process.env.GROQ_API_KEY = 'super-secret-key';
    globalThis.fetch.mockResolvedValue(
      mockResponse({
        ok: false,
        status: 401,
        text: 'invalid authorization: Bearer super-secret-key',
      }),
    );

    const error = await chatCompletion({
      messages: [{ role: 'user', content: 'hi' }],
    }).catch((caught) => caught);

    expect(error).toBeInstanceOf(GroqClientError);
    expect(error.message).not.toContain('super-secret-key');
    expect(error.message).toContain('[redacted]');
  });

  it('treats an empty assistant message as a failure', async () => {
    process.env.GROQ_API_KEY = 'test-key';
    globalThis.fetch.mockResolvedValue(
      mockResponse({ json: { choices: [{ message: { content: '   ' } }] } }),
    );

    await expect(
      chatCompletion({ messages: [{ role: 'user', content: 'hi' }] }),
    ).rejects.toBeInstanceOf(GroqClientError);
  });

  it('aborts and rejects when the timeout elapses', async () => {
    process.env.GROQ_API_KEY = 'test-key';
    vi.useFakeTimers();

    globalThis.fetch.mockImplementation(
      (_url, { signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => {
            const error = new Error('aborted');
            error.name = 'AbortError';
            reject(error);
          });
        }),
    );

    const pending = chatCompletion({
      messages: [{ role: 'user', content: 'hi' }],
      timeoutMs: 50,
    });
    const assertion = expect(pending).rejects.toThrow('Groq request timed out');

    await vi.advanceTimersByTimeAsync(50);
    await assertion;
  });
});
