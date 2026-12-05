import { createAutoReplace } from "./auto-replace";
import type { PendingNavigation } from "./auto-replace";
import type { Setting } from "./setting";

// Fall back to memory on Chrome versions without storage.session.
const pendingInMemory = new Map<number, PendingNavigation>();
const pendingKey = (tabId: number) => `navigation:${tabId}`;

const controller = createAutoReplace({
  async readSettings() {
    const { settings } = await chrome.storage.sync.get("settings");
    return (settings ?? []) as Setting[];
  },
  async readPending(tabId) {
    const key = pendingKey(tabId);
    if (!chrome.storage.session) return pendingInMemory.get(tabId);
    const stored = await chrome.storage.session.get(key);
    return stored[key] as PendingNavigation | undefined;
  },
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
  async navigate(tabId, url) {
    await chrome.tabs.update(tabId, { url });
  },
  now: Date.now,
});

const reportFailure = (): void => console.warn("Replace URL could not complete a navigation.");

chrome.action.onClicked.addListener((tab) => {
  if (tab.id !== undefined && tab.url) {
    void controller.onManualClick(tab.id, tab.url).catch(reportFailure);
  }
});
chrome.webNavigation.onCommitted.addListener((event) => {
  void controller.onNavigation("committed", event).catch(reportFailure);
});
chrome.webNavigation.onHistoryStateUpdated.addListener((event) => {
  void controller.onNavigation("history", event).catch(reportFailure);
});
chrome.webNavigation.onReferenceFragmentUpdated.addListener((event) => {
  void controller.onNavigation("fragment", event).catch(reportFailure);
});
chrome.tabs.onRemoved.addListener((tabId) => {
  void controller.onTabRemoved(tabId).catch(reportFailure);
});
