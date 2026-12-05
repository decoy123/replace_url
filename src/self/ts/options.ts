import $ from "jquery";
import Settings from "./settings";
import type { Setting } from "./setting";

/* storageから設定取得 */
chrome.storage.sync.get("settings", (getItems): void => {
    const getSettings = getItems.settings as Setting[] | undefined;
    const settings = new Settings(getSettings ?? []);

    if (settings.settings === undefined) {
        /* storageに保存している設定がないため処理なし */
    } else {
        /* 設定を復元 */
        settings.restorSettings();
    }

    /* Deleteボタンクリック時 */
    $(document).on("click", ".delete", function (): void {
        /* 行を削除 */
        settings.deleteSettings(this);
    });

    /* Addボタンクリック時 */
    $("#add").on("click", function (): void {
        /* 行を作成 */
        settings.createSettings();
    });

    /* Saveボタンクリック時 */
    $("#save").on("click", function (): void {
        /* 設定を保存 */
        settings.saveSettings();
    });
});