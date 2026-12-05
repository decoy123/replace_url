import Settings from "./settings";
import type { Setting } from "./setting";

const settingsBody = document.querySelector<HTMLTableSectionElement>("#settings-body");
const addButton = document.querySelector<HTMLButtonElement>("#add");
const saveButton = document.querySelector<HTMLButtonElement>("#save");

const saveStatus = document.querySelector<HTMLElement>("#save-status");

if (settingsBody && addButton && saveButton && saveStatus) {
    chrome.storage.sync.get("settings", (items): void => {
        const settings = new Settings(settingsBody);
        for (const item of (items.settings ?? []) as Setting[]) {
            settings.addRow(item);
        }

        let revision = 0;
        const clearStatus = () => {
            revision++;
            saveStatus.textContent = "";
        };
        settingsBody.addEventListener("input", clearStatus);
        settingsBody.addEventListener("click", (event) => {
            if (event.target instanceof HTMLButtonElement) clearStatus();
        });
        addButton.addEventListener("click", () => {
            clearStatus();
            settings.addRow();
        });
        saveButton.addEventListener("click", async () => {
            saveButton.disabled = true;
            saveStatus.textContent = "";
            const savedRevision = revision;
            try {
                if (await settings.save()) {
                    saveStatus.textContent = savedRevision === revision
                        ? "Saved."
                        : "Saved. New changes are not saved yet.";
                }
            } catch {
                saveStatus.textContent = "Couldn't save settings. Try again.";
            } finally {
                saveButton.disabled = false;
            }
        });
    });
}
