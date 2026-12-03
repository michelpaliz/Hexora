import { describe, expect, it, vi } from "vitest";
import { ApiClient, ApiError } from "../src/services/api";
const tokens = { accessToken: "old", refreshToken: "refresh" };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
describe("authenticated API lifecycle", () => {
  it("deduplicates refresh for concurrent 401 responses and retries with the new token", async () => {
    let refreshes = 0;
    const transport = vi.fn(
      async (url: RequestInfo | URL, init?: RequestInit) => {
        if (url === "/api/auth/refresh") {
          refreshes++;
          await new Promise((r) => setTimeout(r, 10));
          return json({ accessToken: "new" });
        }
        return new Headers(init?.headers).get("Authorization") === "Bearer new"
          ? json({ ok: true })
          : json({}, 401);
      },
    );
    const api = new ApiClient(transport);
    api.setSession(tokens);
    const result = await Promise.all([
      api.request("/one"),
      api.request("/two"),
    ]);
    expect(result).toEqual([{ ok: true }, { ok: true }]);
    expect(refreshes).toBe(1);
  });
  it("does not resurrect a logged-out session when refresh finishes late", async () => {
    let complete!: (response: Response) => void;
    const refresh = new Promise<Response>((resolve) => {
      complete = resolve;
    });
    const started = vi.fn();
    const api = new ApiClient(async (url) => {
      if (url === "/api/auth/refresh") {
        started();
        return refresh;
      }
      return json({}, 401);
    });
    api.setSession(tokens);
    const result = api.request("/invoices").catch((error) => error);
    await vi.waitFor(() => expect(started).toHaveBeenCalled());
    api.setSession(null);
    complete(json({ accessToken: "late" }));
    expect(await result).toMatchObject({ name: "AbortError" });
    expect(api.authenticated).toBe(false);
  });
  it("clears invalid refresh credentials but preserves session on temporary server failure", async () => {
    for (const status of [403, 503]) {
      const api = new ApiClient(async (url) =>
        json({}, url === "/api/auth/refresh" ? status : 401),
      );
      api.setSession(tokens);
      api.onExpired = vi.fn();
      await expect(api.request("/invoices")).rejects.toBeInstanceOf(ApiError);
      expect(api.authenticated).toBe(status === 503);
      expect(api.onExpired).toHaveBeenCalledTimes(status === 403 ? 1 : 0);
    }
  });
  it("evaluates a premium rejection without presenting UI or refreshing credentials", async () => {
    const transport = vi.fn(async () =>
      json({ code: "PREMIUM_FEATURE_REQUIRED", message: "Restricted" }, 403),
    );
    const api = new ApiClient(transport);
    api.setSession(tokens);
    await expect(api.request("/restricted")).rejects.toMatchObject({
      status: 403,
      code: "PREMIUM_FEATURE_REQUIRED",
    });
    expect(transport).toHaveBeenCalledTimes(1);
    expect(api.authenticated).toBe(true);
  });
  it("rejects external URLs before sending a bearer token", async () => {
    const transport = vi.fn();
    const api = new ApiClient(transport);
    api.setSession(tokens);
    await expect(api.request("//external.example")).rejects.toThrow();
    expect(transport).not.toHaveBeenCalled();
  });
  it("discards a response from the previous authenticated user", async () => {
    let complete!: (response: Response) => void;
    const api = new ApiClient(
      () =>
        new Promise((resolve) => {
          complete = resolve;
        }),
    );
    api.setSession(tokens);
    const result = api.request("/profile").catch((e) => e);
    api.setSession({ accessToken: "other", refreshToken: "other-refresh" });
    complete(json({ name: "Previous user" }));
    expect(await result).toMatchObject({ name: "AbortError" });
  });
});

it("downloads arbitrary mail attachments without weakening PDF validation", async () => {
  const client = new ApiClient(
    async () =>
      new Response("attachment bytes", {
        headers: { "content-type": "application/octet-stream" },
      }),
  );
  const blob = await client.request<Blob>("/mail/attachments/a?groupId=g", {
    download: true,
  });
  expect(await blob.text()).toBe("attachment bytes");
  await expect(
    client.request("/invoices/i/pdf", { blob: true }),
  ).rejects.toThrow("Invalid PDF response");
});

it("accepts empty successful preference acknowledgements without masking HTTP errors", async () => {
  const api = new ApiClient(async () => new Response(null, { status: 200 }));
  await expect(
    api.request("/users/me/preferences", {
      method: "PATCH",
      body: { globalHeaderPosition: "top" },
      responseType: "none",
    }),
  ).resolves.toBeUndefined();
  const rejected = new ApiClient(async () =>
    json({ message: "Not saved" }, 503),
  );
  await expect(
    rejected.request("/users/me/preferences", {
      method: "PATCH",
      responseType: "none",
    }),
  ).rejects.toMatchObject({ status: 503, message: "Not saved" });
});
