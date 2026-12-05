import { createAutoReplace } from "./auto-replace";
import type { PendingNavigation } from "./auto-replace";
import type { Setting } from "./setting";

// Fall back to memory on Chrome versions without storage.session.
const pendingInMemory = new Map<number, PendingNavigation>();
/** Namespaces the one-shot navigation marker by tab. */
const pendingKey = (tabId: number) => `navigation:${tabId}`;

const controller = createAutoReplace({
  /** Loads the rules saved by the options page in their configured order. */
  async readSettings() {
    const { settings } = await chrome.storage.sync.get("settings");
    return (settings ?? []) as Setting[];
  },
  /** Reads the expected destination, using session storage across worker restarts. */
  async readPending(tabId) {
    const key = pendingKey(tabId);
    if (!chrome.storage.session) return pendingInMemory.get(tabId);
    const stored = await chrome.storage.session.get(key);
    return stored[key] as PendingNavigation | undefined;
  },
  /** Stores or clears the expected destination in the available storage. */
  async writePending(tabId, pending) {
    const key = pendingKey(tabId);
    if (!chrome.storage.session) {
      if (pending) pendingInMemory.set(tabId, pending);
      else pendingInMemory.delete(tabId);
      return;
    }
    if (pending) await chrome.storage.session.set({ [key]: pending });
    else await chrome.storage.session.remove(key);
  },
  /** Navigates the existing tab instead of opening a new one. */
  async navigate(tabId, url) {
    await chrome.tabs.update(tabId, { url });
  },
  now: Date.now,
});

/** Reports a failure without logging the tab URL or rule contents. */
const reportFailure = (): void => console.warn("Replace URL could not complete a navigation.");

// Run manual replacement for the tab where the toolbar icon was clicked.
chrome.action.onClicked.addListener((tab) => {
  if (tab.id !== undefined && tab.url) {
    void controller.onManualClick(tab.id, tab.url).catch(reportFailure);
  }
});
// Forward committed page loads, including reloads.
chrome.webNavigation.onCommitted.addListener((event) => {
  void controller.onNavigation("committed", event).catch(reportFailure);
});
// Forward same-document history updates, such as SPA path changes.
chrome.webNavigation.onHistoryStateUpdated.addListener((event) => {
  void controller.onNavigation("history", event).catch(reportFailure);
});
// Forward fragment updates; the controller distinguishes hash routes from anchors.
chrome.webNavigation.onReferenceFragmentUpdated.addListener((event) => {
  void controller.onNavigation("fragment", event).catch(reportFailure);
});
// Release per-tab state when Chrome closes the tab.
chrome.tabs.onRemoved.addListener((tabId) => {
  void controller.onTabRemoved(tabId).catch(reportFailure);
});
