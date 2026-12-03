import { parseTokens } from "./contracts";

type Tokens = ReturnType<typeof parseTokens>;
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}
type Options = {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  blob?: boolean;
  download?: boolean;
  responseType?: "none";
};

/** Same-origin only. Authorization never travels to document/CDN URLs. */
export class ApiClient {
  private tokens: Tokens | null = null;
  private epoch = 0;
  private refreshFlight: Promise<void> | null = null;
  onExpired: () => void = () => {};
  language = "es";
  constructor(
    private transport: typeof fetch = (...args) => fetch(...args),
    private storage?: Storage,
  ) {
    try {
      const saved = storage?.getItem("hexora.react.session");
      if (saved) this.tokens = parseTokens(JSON.parse(saved));
    } catch {
      try {
        storage?.removeItem("hexora.react.session");
      } catch {
        /* Storage unavailable. */
      }
    }
  }
  get authenticated() {
    return this.tokens !== null;
  }
  setSession(tokens: Tokens | null) {
    this.epoch++;
    this.tokens = tokens;
    this.refreshFlight = null;
    try {
      if (tokens)
        this.storage?.setItem("hexora.react.session", JSON.stringify(tokens));
      else this.storage?.removeItem("hexora.react.session");
    } catch {
      /* Memory-only session remains usable when storage is disabled. */
    }
  }
  private assertCurrent(epoch: number, signal?: AbortSignal) {
    if (this.epoch !== epoch || signal?.aborted)
      throw new DOMException("Request superseded", "AbortError");
  }
  private async decode(
    response: Response,
    blob = false,
    download = false,
    ignoreBody = false,
  ) {
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
        code?: string;
      };
      throw new ApiError(
        response.status,
        payload.message || `HTTP ${response.status}`,
        payload.code,
      );
    }
    if (ignoreBody) return undefined;
    if (download) return response.blob();
    if (blob) {
      if (!response.headers.get("content-type")?.includes("application/pdf"))
        throw new ApiError(502, "Invalid PDF response");
      return response.blob();
    }
    return response.status === 204 ? null : response.json();
  }
  async login(email: string, password: string) {
    this.setSession(null);
    const epoch = this.epoch;
    const response = await this.transport("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept-Language": this.language,
      },
      body: JSON.stringify({ email, password }),
    });
    const data = (await this.decode(response)) as Record<string, unknown>;
    this.assertCurrent(epoch);
    if (data.mustChangePassword === true)
      throw new ApiError(
        403,
        "PASSWORD_CHANGE_REQUIRED",
        "PASSWORD_CHANGE_REQUIRED",
      );
    this.setSession(parseTokens(data));
  }
  private async refresh(epoch: number) {
    if (!this.refreshFlight) {
      const refreshToken = this.tokens?.refreshToken;
      const flight = (async () => {
        if (!refreshToken) throw new ApiError(401, "Session expired");
        const response = await this.transport("/api/auth/refresh", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        });
        const data = await this.decode(response);
        this.assertCurrent(epoch);
        this.tokens = parseTokens(data, refreshToken);
        try {
          this.storage?.setItem(
            "hexora.react.session",
            JSON.stringify(this.tokens),
          );
        } catch {
          /* Memory fallback. */
        }
      })();
      this.refreshFlight = flight;
      void flight
        .finally(() => {
          if (this.refreshFlight === flight) this.refreshFlight = null;
        })
        .catch(() => {});
    }
    try {
      await this.refreshFlight;
    } catch (error) {
      if (
        epoch === this.epoch &&
        error instanceof ApiError &&
        [400, 401, 403].includes(error.status)
      ) {
        this.setSession(null);
        this.onExpired();
      }
      throw error;
    }
  }
  async request<T = unknown>(path: string, options: Options = {}): Promise<T> {
    if (!path.startsWith("/") || path.startsWith("//"))
      throw new Error("API path must be relative");
    const epoch = this.epoch;
    const send = () => {
      this.assertCurrent(epoch, options.signal);
      const multipart = options.body instanceof FormData;
      return this.transport(`/api${path}`, {
        method: options.method || "GET",
        signal: options.signal,
        headers: {
          "Accept-Language": this.language,
          ...(this.tokens
            ? { Authorization: `Bearer ${this.tokens.accessToken}` }
            : {}),
          ...(!multipart && options.body !== undefined
            ? { "Content-Type": "application/json" }
            : {}),
        },
        body:
          options.body === undefined
            ? undefined
            : multipart
              ? (options.body as FormData)
              : JSON.stringify(options.body),
      });
    };
    const sentToken = this.tokens?.accessToken;
    let response = await send();
    this.assertCurrent(epoch, options.signal);
    if (response.status === 401 && this.tokens) {
      if (sentToken === this.tokens.accessToken) await this.refresh(epoch);
      this.assertCurrent(epoch, options.signal);
      response = await send();
      this.assertCurrent(epoch, options.signal);
      if (response.status === 401) {
        this.setSession(null);
        this.onExpired();
        throw new ApiError(401, "Session expired");
      }
    }
    const result = await this.decode(
      response,
      options.blob,
      options.download,
      options.responseType === "none",
    );
    this.assertCurrent(epoch, options.signal);
    return result as T;
  }
}
let storage: Storage | undefined;
try {
  storage = typeof window === "undefined" ? undefined : window.sessionStorage;
} catch {
  /* Restricted browser. */
}
export const api = new ApiClient(undefined, storage);
