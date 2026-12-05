import type { Setting } from "./setting";

/* 拡張機能アイコンクリック時 */
chrome.action.onClicked.addListener((): void => {
    /* アクティブタブの情報取得 */
    chrome.tabs.query({ currentWindow: true, active: true }, (tabs): void => {
        /* 置換設定取得 */
        chrome.storage.sync.get("settings", (getItems): void => {
            const getSettings = (getItems.settings ?? []) as Setting[];
            if (!tabs[0]?.url || !getSettings.length) return;
            /* 置換用URL作成 */
            let newUrl: string = tabs[0].url;
            for (let i: number = 0; i < getSettings.length; i++) {
                const setting: Setting = getSettings[i];
                if (setting["enabled"] === true) {
                    newUrl = newUrl.replace(new RegExp(setting["before"]), setting["after"]);
                }
            }
            /* 置換後のURLにアクセス */
            chrome.tabs.update(
                { url: newUrl }
            );
        });
    });
});