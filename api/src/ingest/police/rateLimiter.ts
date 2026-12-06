/**
 * rateLimiter.ts
 * A token-bucket rate limiter: allows short bursts but keeps the average
 * request rate under a limit. Calls to take() queue up in order.
 */

type Options = {
  perSecond: number;
  burst: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
};

export type RateLimiter = { take(): Promise<void> };

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createRateLimiter({ perSecond, burst, now = Date.now, sleep = defaultSleep }: Options): RateLimiter {
  let tokens = burst;
  let last = now();
  let queue: Promise<void> = Promise.resolve();

  function refill() {
    const t = now();
    tokens = Math.min(burst, tokens + ((t - last) / 1000) * perSecond);
    last = t;
  }

  return {
    take() {
      const turn = queue.then(async () => {
        refill();
        if (tokens < 1) {
          await sleep(((1 - tokens) / perSecond) * 1000);
          refill();
        }
        tokens -= 1;
      });
      queue = turn.catch(() => {});
      return turn;
    },
  };
}
