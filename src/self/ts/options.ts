import Settings from "./settings";
import type { Setting } from "./setting";

const settingsBody = document.querySelector<HTMLTableSectionElement>("#settings-body");
const addButton = document.querySelector<HTMLButtonElement>("#add");
const saveButton = document.querySelector<HTMLButtonElement>("#save");

if (settingsBody && addButton && saveButton) {
    chrome.storage.sync.get("settings", (items): void => {
        const settings = new Settings(settingsBody);
        for (const item of (items.settings ?? []) as Setting[]) {
            settings.addRow(item);
        }

        addButton.addEventListener("click", () => settings.addRow());
        saveButton.addEventListener("click", () => settings.save());
    });
}
