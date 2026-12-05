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
                    // Treat a missing useRegex as on so rules saved by older versions
                    // still match as regular expressions after an upgrade.
                    if (setting.useRegex === false) {
                        // A function also keeps replacement strings like "$1" literal.
                        newUrl = newUrl.replace(setting.before, () => setting.after);
                    } else {
                        try {
                            newUrl = newUrl.replace(new RegExp(setting.before), setting.after);
                        } catch (error) {
                            if (!(error instanceof SyntaxError)) throw error;
                            // Skip invalid rules saved by older versions.
                        }
                    }
                }
            }
            /* 置換後のURLにアクセス */
            chrome.tabs.update(
                { url: newUrl }
            );
        });
    });
});