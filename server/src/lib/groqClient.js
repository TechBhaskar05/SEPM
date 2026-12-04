/**
 * Low-level Groq chat-completion transport.
 *
 * This is the only module that knows the Groq endpoint, auth header and wire
 * format. `aiService` owns prompts and response validation; no other file may
 * call Groq directly (conventions.md, "AI integration rules").
 *
 * Uses the platform `fetch` (Node >= 20) so the app needs no extra SDK. Every
 * request is bounded by an AbortController timeout; a hung upstream must not
 * hold an HTTP request open indefinitely.
 */

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

const configuredTimeout = Number(process.env.GROQ_TIMEOUT_MS);

/** Request deadline. Overridable with GROQ_TIMEOUT_MS; defaults to 7 seconds. */
export const DEFAULT_GROQ_TIMEOUT_MS =
  Number.isFinite(configuredTimeout) && configuredTimeout > 0
    ? configuredTimeout
    : 7000;

/** Model used when GROQ_MODEL is not set. Supports JSON response mode on Groq. */
export const DEFAULT_GROQ_MODEL = process.env.GROQ_MODEL || 'qwen/qwen3.8-27b';

/** Transport failure with optional HTTP status. Never contains the API key. */
export class GroqClientError extends Error {
  constructor(message, { status = null, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'GroqClientError';
    this.status = status;
  }
}

function redactSecret(text, secret) {
  return secret ? String(text).split(secret).join('[redacted]') : String(text);
}

/**
 * Sends one chat completion and returns the assistant's text content.
 *
 * @param {object} options
 * @param {Array<{role: string, content: string}>} options.messages
 * @param {string} [options.model]
 * @param {number} [options.temperature]
 * @param {number} [options.maxTokens]
 * @param {number} [options.timeoutMs]
 * @param {object} [options.responseFormat]  e.g. `{ type: 'json_object' }`.
 * @returns {Promise<string>} Non-empty assistant content.
 * @throws {GroqClientError} on missing config, timeout, HTTP failure or an
 *   empty/malformed response.
 */
export async function chatCompletion({
  messages,
  model = DEFAULT_GROQ_MODEL,
  temperature = 0.2,
  maxTokens = 200,
  timeoutMs = DEFAULT_GROQ_TIMEOUT_MS,
  responseFormat,
} = {}) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new GroqClientError('GROQ_API_KEY is not configured');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        ...(responseFormat ? { response_format: responseFormat } : {}),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      // Read a short body for the server log; never surface it to the client.
      // Redact the key defensively in case an upstream error echoes it.
      const detail = await response.text().catch(() => '');
      const safeDetail = redactSecret(detail, apiKey);
      throw new GroqClientError(
        `Groq request failed with status ${response.status}${
          safeDetail ? `: ${safeDetail.slice(0, 200)}` : ''
        }`,
        { status: response.status },
      );
    }

    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;

    if (typeof content !== 'string' || content.trim() === '') {
      throw new GroqClientError('Groq returned an empty response');
    }

    return content;
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new GroqClientError('Groq request timed out', { cause: error });
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
