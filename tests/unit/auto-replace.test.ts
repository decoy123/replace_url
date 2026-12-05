import { describe, expect, it, vi } from "vite-plus/test";
import { createAutoReplace } from "../../src/self/ts/auto-replace";
import type { Navigation, PendingNavigation } from "../../src/self/ts/auto-replace";
import type { Setting } from "../../src/self/ts/setting";

const origin = "https://example.com";

/** Builds an active top-level navigation event with optional overrides. */
function event(path: string, changes: Partial<Navigation> = {}): Navigation {
  return {
    tabId: 7,
    frameId: 0,
    documentId: "main",
    documentLifecycle: "active",
    transitionType: "link",
    transitionQualifiers: [],
    url: origin + path,
    ...changes,
  };
}

/** Builds an enabled plain-text rule with automatic replacement turned on. */
function auto(before: string, after: string): Setting {
  return { before, after, auto: true, enabled: true, useRegex: false };
}

/** Creates an isolated controller with a fake clock, storage, and navigation spy. */
function setup(rules: Setting[] = [auto("/en/", "/ja/")]) {
  const pending = new Map<number, PendingNavigation>();
  let clock = 100;
  const navigate = vi.fn(async (_tabId: number, _url: string) => {});
  const io = {
    async readSettings() {
      return rules;
    },
    async readPending(tabId: number) {
      return pending.get(tabId);
    },
    async writePending(tabId: number, value: PendingNavigation | undefined) {
      if (value) pending.set(tabId, value);
      else pending.delete(tabId);
    },
    navigate,
    now: () => clock,
  };
  return {
    io,
    pending,
    navigate,
    controller: createAutoReplace(io),
    tick: (ms: number) => {
      clock += ms;
    },
  };
}

describe("automatic URL replacement", () => {
  it("leaves existing rules and disabled Auto rules off", async () => {
    const { controller, navigate } = setup([
      { before: "/en/", after: "/de/", enabled: true },
      { ...auto("/en/", "/it/"), enabled: false },
      { ...auto("/en/", "/fr/"), auto: false },
    ]);
    await controller.onNavigation("committed", event("/en/a"));
    expect(navigate).not.toHaveBeenCalled();
  });

  it("applies all enabled Auto rules in order and navigates only to the final URL", async () => {
    const { controller, navigate, pending } = setup([
      auto("/en/", "/ja/"),
      auto(origin + "/ja/", "https://other.example/"),
    ]);
    navigate.mockImplementationOnce(async (tabId, url) => {
      expect(pending.get(tabId)?.url).toBe(url);
    });
    await controller.onNavigation("committed", event("/en/a"));
    expect(navigate.mock.calls).toEqual([[7, "https://other.example/a"]]);
  });

  it("evaluates a new committed event after a same-URL reload", async () => {
    const rules: Setting[] = [];
    const { controller, navigate } = setup(rules);
    await controller.onNavigation("committed", event("/en/a"));
    rules.push(auto("/en/", "/ja/"));
    await controller.onNavigation("committed", event("/en/a", { transitionType: "reload" }));
    expect(navigate.mock.calls).toEqual([[7, origin + "/ja/a"]]);
  });

  it("handles SPA path and query changes but not history updates to the same URL", async () => {
    const rules: Setting[] = [];
    const { controller, navigate } = setup(rules);
    await controller.onNavigation("committed", event("/en/a"));
    rules.push(auto("/en/", "/ja/"));
    await controller.onNavigation("history", event("/en/a"));
    await controller.onNavigation("history", event("/en/a?q=1"));
    expect(navigate.mock.calls).toEqual([[7, origin + "/ja/a?q=1"]]);
  });

  it("handles hash-based routes but ignores ordinary fragment links", async () => {
    const { controller, navigate } = setup([auto("/inbox", "/settings"), auto("#pricing", "#faq")]);
    await controller.onNavigation("fragment", event("/help#pricing"));
    await controller.onNavigation("fragment", event("/#/inbox"));
    expect(navigate.mock.calls).toEqual([[7, origin + "/#/settings"]]);
  });

  it("ignores forward/back, form submissions, subframes, and non-active documents", async () => {
    const { controller, navigate } = setup();
    await controller.onNavigation(
      "committed",
      event("/en/a", { transitionQualifiers: ["forward_back"] }),
    );
    await controller.onNavigation(
      "history",
      event("/en/b", { transitionQualifiers: ["forward_back"] }),
    );
    await controller.onNavigation("committed", event("/en/c", { transitionType: "form_submit" }));
    await controller.onNavigation("committed", event("/en/d", { frameId: 1 }));
    await controller.onNavigation("committed", event("/en/e", { documentLifecycle: "prerender" }));
    expect(navigate).not.toHaveBeenCalled();
  });

  it.each(["javascript:alert(1)", "file:///tmp/a", "not a URL"])(
    "does not open an unsupported or invalid destination (%s)",
    async (dest) => {
      const { controller, navigate } = setup([auto(origin + "/en/a", dest)]);
      await controller.onNavigation("committed", event("/en/a"));
      expect(navigate).not.toHaveBeenCalled();
    },
  );

  it("rejects non-HTTP source URLs and skips normalized no-op replacements", async () => {
    const { controller, navigate } = setup([
      auto("ftp://example.com/en/a", "https://example.com/a"),
      auto("https://example.com/en/a", "https://example.com:443/en/a"),
    ]);
    await controller.onNavigation("committed", event("", { url: "ftp://example.com/en/a" }));
    await controller.onNavigation("committed", event("/en/a"));
    expect(navigate).not.toHaveBeenCalled();
  });

  it("suppresses the destination once even when the worker restarts", async () => {
    const { controller, io, navigate } = setup([auto("/en/", "/en/sale/")]);
    await controller.onNavigation("committed", event("/en/a"));
    const restarted = createAutoReplace(io);
    await restarted.onNavigation("committed", event("/en/sale/a"));
    expect(navigate).toHaveBeenCalledTimes(1);
    await restarted.onNavigation("committed", event("/en/sale/a", { transitionType: "reload" }));
    expect(navigate).toHaveBeenLastCalledWith(7, origin + "/en/sale/sale/a");
  });

  it("does not suppress the source if the site goes back after committing the destination", async () => {
    const { controller, navigate } = setup();
    await controller.onNavigation("committed", event("/en/a"));
    await controller.onNavigation("committed", event("/ja/a"));
    await controller.onNavigation(
      "committed",
      event("/en/a", { transitionQualifiers: ["client_redirect"] }),
    );
    expect(navigate.mock.calls).toEqual([
      [7, origin + "/ja/a"],
      [7, origin + "/ja/a"],
    ]);
  });

  it("does not suppress the source if the server redirects before the destination commits", async () => {
    const { controller, navigate } = setup();
    await controller.onNavigation("committed", event("/en/a"));
    await controller.onNavigation(
      "committed",
      event("/en/a", { transitionQualifiers: ["server_redirect"] }),
    );
    expect(navigate).toHaveBeenCalledTimes(2);
  });

  it("recognizes other event types as the result of its own rewrite", async () => {
    const { controller, navigate } = setup([auto("#/inbox", "#/inbox/archive")]);
    await controller.onNavigation("fragment", event("/#/inbox"));
    await controller.onNavigation("fragment", event("/#/inbox/archive"));
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it("does not suppress the same URL in another tab", async () => {
    const { controller, navigate } = setup([auto("/en/", "/en/sale/")]);
    await controller.onNavigation("committed", event("/en/a"));
    await controller.onNavigation("committed", event("/en/sale/a", { tabId: 8 }));
    expect(navigate).toHaveBeenLastCalledWith(8, origin + "/en/sale/sale/a");
  });

  it("does not suppress an expired destination", async () => {
    const { controller, navigate, tick } = setup([auto("/en/", "/en/sale/")]);
    await controller.onNavigation("committed", event("/en/a"));
    tick(31_000);
    await controller.onNavigation("committed", event("/en/sale/a"));
    expect(navigate).toHaveBeenCalledTimes(2);
  });

  it("removes the marker when navigation fails or the tab closes", async () => {
    const { controller, pending, navigate } = setup();
    navigate.mockRejectedValueOnce(new Error("tab disappeared"));
    await expect(controller.onNavigation("committed", event("/en/a"))).rejects.toThrow(
      "tab disappeared",
    );
    expect(pending.has(7)).toBe(false);
    await controller.onNavigation("committed", event("/en/a"));
    await controller.onTabRemoved(7);
    expect(pending.has(7)).toBe(false);
  });

  it("keeps manual replacement for rules without Auto and avoids reprocessing its destination", async () => {
    const { controller, navigate } = setup([
      { before: "/en/", after: "/ja/", enabled: true, useRegex: false },
      auto("#extra", "#next"),
    ]);
    await controller.onManualClick(7, origin + "/en/a");
    await controller.onNavigation("committed", event("/ja/a"));
    expect(navigate.mock.calls).toEqual([[7, origin + "/ja/a"]]);
  });
});
