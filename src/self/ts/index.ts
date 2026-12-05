import { replaceUrl } from "./replace-url";
import type { Setting } from "./setting";

/* 拡張機能アイコンクリック時 */
chrome.action.onClicked.addListener((): void => {
  /* アクティブタブの情報取得 */
  chrome.tabs.query({ currentWindow: true, active: true }, (tabs): void => {
    /* 置換設定取得 */
    chrome.storage.sync.get("settings", (getItems): void => {
      const getSettings = (getItems.settings ?? []) as Setting[];
      if (!tabs[0]?.url || !getSettings.length) return;
      /* 置換後のURLにアクセス */
      chrome.tabs.update({ url: replaceUrl(tabs[0].url, getSettings) });
    });
  });
});
