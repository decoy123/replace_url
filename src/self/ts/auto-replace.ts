import { replaceUrl } from "./replace-url";
import type { Setting } from "./setting";

export type NavigationKind = "committed" | "history" | "fragment";
export interface Navigation {
  tabId: number;
  frameId: number;
  documentId?: string;
  documentLifecycle?: string;
  transitionType: string;
  transitionQualifiers: readonly string[];
  url: string;
}
export interface PendingNavigation {
  url: string;
  expiresAt: number;
}

interface NavigationIO {
  readSettings(): Promise<readonly Setting[]>;
  readPending(tabId: number): Promise<PendingNavigation | undefined>;
  writePending(tabId: number, pending: PendingNavigation | undefined): Promise<void>;
  navigate(tabId: number, url: string): Promise<void>;
  now(): number;
}

const pendingLifetimeMs = 30_000;

/** Parses an absolute URL and accepts only HTTP(S) destinations for Auto. */
function httpUrl(value: string): URL | undefined {
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:") return url;
  } catch {
    // A rule can produce an invalid URL; leave the page where it is.
  }
}

/** Coordinates manual and automatic replacements using injectable browser operations. */
export function createAutoReplace(io: NavigationIO) {
  const queues = new Map<number, Promise<void>>();
  // Keep only the latest observed URL per tab, for unchanged same-document events.
  const observed = new Map<number, { documentId?: string; url: string }>();

  /** Runs work in arrival order for one tab without blocking other tabs. */
  function enqueue(tabId: number, run: () => Promise<void>): Promise<void> {
    const task = (queues.get(tabId) ?? Promise.resolve()).then(run);
    const tail = task.then(
      () => {},
      () => {},
    );
    queues.set(tabId, tail);
    void tail.then(() => {
      if (queues.get(tabId) === tail) queues.delete(tabId);
    });
    return task;
  }

  /** Marks the destination before navigating so its own event is not processed again. */
  async function navigate(tabId: number, url: string): Promise<void> {
    const normalized = httpUrl(url)?.href;
    if (normalized) {
      // The navigation notification can arrive before tabs.update resolves.
      await io.writePending(tabId, { url: normalized, expiresAt: io.now() + pendingLifetimeMs });
    }
    try {
      await io.navigate(tabId, url);
    } catch (error) {
      if (normalized) await io.writePending(tabId, undefined);
      throw error;
    }
  }

  /** Applies eligible Auto rules to an active main-frame navigation event. */
  function onNavigation(kind: NavigationKind, event: Navigation): Promise<void> {
    const { tabId, frameId, documentId, documentLifecycle } = event;
    if (tabId < 0 || frameId !== 0 || (documentLifecycle && documentLifecycle !== "active")) {
      return Promise.resolve();
    }

    return enqueue(tabId, async () => {
      const previous = observed.get(tabId);
      observed.set(tabId, { documentId, url: event.url });
      const source = httpUrl(event.url);

      // Match only our expected destination on this tab, never the original URL.
      const pending = await io.readPending(tabId);
      const isOwnNavigation =
        pending !== undefined && pending.expiresAt > io.now() && pending.url === source?.href;
      if (pending && (isOwnNavigation || kind === "committed" || pending.expiresAt <= io.now())) {
        await io.writePending(tabId, undefined);
      }
      if (
        isOwnNavigation ||
        !source ||
        event.transitionType === "form_submit" ||
        event.transitionQualifiers.indexOf("forward_back") !== -1
      ) {
        return;
      }

      if (kind === "fragment" && !source.hash.startsWith("#/")) return;
      if (
        kind === "history" &&
        previous?.documentId === documentId &&
        previous?.url === event.url
      ) {
        return;
      }

      const rules = (await io.readSettings()).filter(
        (rule) => rule.enabled === true && rule.auto === true,
      );
      const target = httpUrl(replaceUrl(event.url, rules));
      // Do not re-check the current tab URL: apply the rules to the event's URL.
      if (target && target.href !== source.href) await navigate(tabId, target.href);
    });
  }

  return {
    onNavigation,
    /** Applies all enabled rules to the clicked tab, regardless of the Auto checkbox. */
    onManualClick(tabId: number, url: string): Promise<void> {
      return enqueue(tabId, async () => {
        const rules = await io.readSettings();
        if (rules.length) await navigate(tabId, replaceUrl(url, rules));
      });
    },
    /** Clears navigation state after previously queued work for the closed tab. */
    onTabRemoved(tabId: number): Promise<void> {
      return enqueue(tabId, async () => {
        observed.delete(tabId);
        await io.writePending(tabId, undefined);
      });
    },
  };
}
