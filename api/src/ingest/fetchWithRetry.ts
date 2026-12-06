/**
 * fetchWithRetry.ts
 * fetch() with a timeout, a User-Agent, and retries with exponential backoff and
 * jitter for network errors, 5xx and 429. Other HTTP errors (like 404) fail at once.
 * Callers can change which statuses are retried with retryOn.
 */

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    url: string,
  ) {
    super(`HTTP ${status} for ${url}`);
  }
}

type Options = {
  retries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  method?: "GET" | "HEAD";
  headers?: Record<string, string>;
  fetchFn?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  retryOn?: (status: number) => boolean;
};

export const USER_AGENT =
  "Mozilla/5.0 (compatible; BoroughLens/1.0; +https://github.com/audrey06lee05/boroughlens)";

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export const defaultRetryOn = (status: number) => status === 429 || status >= 500;

export async function fetchWithRetry(
  url: string,
  options: Options = {},
): Promise<Response> {
  const {
    retries = 3,
    baseDelayMs = 1000,
    timeoutMs = 30_000,
    method = "GET",
    headers = {},
    fetchFn = fetch,
    sleep = defaultSleep,
    retryOn = defaultRetryOn,
  } = options;

  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetchFn(url, {
        method,
        headers: { "User-Agent": USER_AGENT, ...headers },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new HttpError(res.status, url);
      return res;
    } catch (err) {
      const retryable = err instanceof HttpError ? retryOn(err.status) : true;
      if (attempt >= retries || !retryable) throw err;
      const delay = baseDelayMs * 2 ** attempt * (0.5 + Math.random() / 2);
      console.warn(
        `Request failed (${(err as Error).message}); retry ${attempt + 1}/${retries} in ${Math.round(delay)}ms`,
      );
      await sleep(delay);
    }
  }
}
