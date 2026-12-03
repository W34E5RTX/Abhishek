import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPublicJson } from "./publicData";

let testCase = 0;
const uniqueUrl = () => `/api/test?case=${++testCase}`;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("public data requests", () => {
  it("deduplicates concurrent requests and caches successful responses", async () => {
    const body = [{ slug: "sample" }];
    let resolveResponse!: (value: { ok: boolean; json: () => Promise<unknown> }) => void;
    const response = new Promise<{ ok: boolean; json: () => Promise<unknown> }>((resolve) => {
      resolveResponse = resolve;
    });
    const fetchMock = vi.fn().mockReturnValue(response);
    vi.stubGlobal("fetch", fetchMock);
    const url = uniqueUrl();

    const first = fetchPublicJson(url);
    const second = fetchPublicJson(url);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveResponse({ ok: true, json: async () => body });
    await expect(first).resolves.toEqual(body);
    await expect(second).resolves.toEqual(body);
    await expect(fetchPublicJson(url)).resolves.toEqual(body);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not cache failed responses", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, json: async () => ({ error: "Unavailable" }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ready: true }) });
    vi.stubGlobal("fetch", fetchMock);
    const url = uniqueUrl();

    await expect(fetchPublicJson(url)).rejects.toThrow("Unavailable");
    await expect(fetchPublicJson(url)).resolves.toEqual({ ready: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
