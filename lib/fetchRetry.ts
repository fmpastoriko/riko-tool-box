export async function postJsonWithRetry(
  url: string,
  body: unknown,
  opts: {
    timeoutMs: number;
    retries: number;
    signal: AbortSignal;
    onRetry?: (attempt: number) => void;
  },
): Promise<Response | null> {
  for (let attempt = 0; attempt < opts.retries; attempt++) {
    try {
      return await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.any([
          opts.signal,
          AbortSignal.timeout(opts.timeoutMs * (attempt + 1)),
        ]),
      });
    } catch (e) {
      if (opts.signal.aborted) throw e;
      if (e instanceof Error && e.name === "TimeoutError") {
        opts.onRetry?.(attempt + 1);
        continue;
      }
      throw e;
    }
  }
  return null;
}
