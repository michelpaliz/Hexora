import { describe, it, expect, beforeEach, vi } from "vitest";
import { toast, trackOperation, useToasts } from "../src/components/toast/toast";

const live = () => useToasts.getState().toasts.filter((t) => !t.leaving);

describe("toast store", () => {
  beforeEach(() => toast.clear());

  it("tracks an operation in one toast and only succeeds after it resolves", async () => {
    let resolve!: (v: string) => void;
    const pending = trackOperation(() => new Promise<string>((r) => (resolve = r)), {
      key: "op", loading: "Saving", success: "Saved", error: "Failed",
    });
    expect(live().map((t) => [t.kind, t.title])).toEqual([["loading", "Saving"]]);
    resolve("ok");
    await pending;
    expect(live().map((t) => [t.kind, t.title, t.duration])).toEqual([["success", "Saved", 3000]]);
  });

  it("turns failures into errors with an optional safe retry", async () => {
    const retry = vi.fn();
    await expect(
      trackOperation(() => Promise.reject(new Error("x")), {
        key: "op", loading: "Saving", success: "Saved", error: "Failed",
        retry: () => retry, retryLabel: "Retry",
      }),
    ).rejects.toThrow("x");
    const [t] = live();
    expect([t.kind, t.title, t.duration, t.action?.label]).toEqual(["error", "Failed", 6000, "Retry"]);
    t.action!.onClick();
    expect(retry).toHaveBeenCalledOnce();
  });

  it("re-reports the outcome if the loading toast was dismissed", async () => {
    let resolve!: () => void;
    const pending = trackOperation(() => new Promise<void>((r) => (resolve = r)), {
      key: "op", loading: "Saving", success: "Saved", error: "Failed",
    });
    toast.dismiss(live()[0].id);
    resolve();
    await pending;
    expect(live().map((t) => t.title)).toEqual(["Saved"]);
  });

  it("deduplicates by key and keeps errors in the assertive announcement", () => {
    toast.success("A", { key: "k" });
    toast.success("B", { key: "k" });
    expect(live().map((t) => t.title)).toEqual(["B"]);
    toast.error("Broken");
    const a = useToasts.getState().announcement;
    expect([a.polite, a.assertive]).toEqual(["B", "Broken"]);
  });

  it("never drops an in-flight loading toast to enforce the cap", () => {
    toast.loading("Uploading");
    toast.info("1");
    toast.info("2");
    toast.info("3");
    expect(live().map((t) => t.title)).toEqual(["Uploading", "2", "3"]);
  });
});
