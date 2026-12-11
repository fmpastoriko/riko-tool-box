import { test } from "node:test";
import assert from "node:assert/strict";
import { postJsonWithRetry } from "./fetchRetry.ts";

function waitForAbort(signal: AbortSignal | null | undefined): Promise<never> {
  return new Promise((_resolve, reject) => {
    if (!signal) return;
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    signal.addEventListener("abort", () => reject(signal.reason), {
      once: true,
    });
  });
}

test("retries a timed out request and returns the next response", async () => {
  const originalFetch = globalThis.fetch;
  const retried: number[] = [];
  let calls = 0;
  globalThis.fetch = (async (_url, init) => {
    calls++;
    if (calls === 1) await waitForAbort(init?.signal ?? null);
    return new Response("{}");
  }) as typeof fetch;
  try {
    const res = await postJsonWithRetry(
      "/generate",
      { topic: "hewan" },
      {
        timeoutMs: 20,
        retries: 3,
        signal: new AbortController().signal,
        onRetry: (attempt) => retried.push(attempt),
      },
    );
    assert.ok(res);
    assert.equal(res.status, 200);
    assert.equal(calls, 2);
    assert.deepEqual(retried, [1]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("returns null after every attempt times out", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async (_url, init) => {
    calls++;
    await waitForAbort(init?.signal ?? null);
    return new Response("{}");
  }) as typeof fetch;
  try {
    const res = await postJsonWithRetry("/generate", {}, {
      timeoutMs: 20,
      retries: 3,
      signal: new AbortController().signal,
    });
    assert.equal(res, null);
    assert.equal(calls, 3);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
