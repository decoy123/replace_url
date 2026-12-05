import type { Setting } from "./setting";

export default class Settings {
    constructor(private readonly body: HTMLTableSectionElement) {}

    addRow(setting: Setting = { before: "", after: "", enabled: false, useRegex: false }): void {
        const row = this.body.insertRow();

        const before = this.addInput(row, "before", "text");
        before.className = "before";
        before.value = setting.before;

        const after = this.addInput(row, "after", "text");
        after.value = setting.after;
        const useRegex = this.addInput(row, "useRegex", "checkbox");
        // Rules saved before Use regex have no useRegex value. Keep the checkbox on
        // for those rules after an upgrade because they originally used regex.
        useRegex.checked = setting.useRegex !== false;
        useRegex.setAttribute("aria-label", "Use regular expression");
        const clearError = () => before.setCustomValidity("");
        before.addEventListener("input", clearError);
        useRegex.addEventListener("change", clearError);
        this.addInput(row, "enabled", "checkbox").checked = setting.enabled;

        const button = document.createElement("button");
        button.type = "button";
        button.className = "delete";
        button.textContent = "Delete";
        button.addEventListener("click", () => row.remove());
        row.insertCell().append(button);
    }

    async save(): Promise<boolean> {
        for (const row of this.body.rows) {
            const before = row.querySelector<HTMLInputElement>('[name="before"]')!;
            const useRegex = row.querySelector<HTMLInputElement>('[name="useRegex"]')!.checked;
            before.setCustomValidity("");
            if (useRegex) {
                try {
                    new RegExp(before.value);
                } catch {
                    before.setCustomValidity("Enter a valid regular expression or turn off Use regex.");
                    before.reportValidity();
                    return false;
                }
            }
        }

        const settings = Array.from(this.body.rows, (row): Setting => ({
            before: row.querySelector<HTMLInputElement>('[name="before"]')!.value,
            after: row.querySelector<HTMLInputElement>('[name="after"]')!.value,
            useRegex: row.querySelector<HTMLInputElement>('[name="useRegex"]')!.checked,
            enabled: row.querySelector<HTMLInputElement>('[name="enabled"]')!.checked,
        }));
        await chrome.storage.sync.set({ settings });
        return true;
    }

    private addInput(row: HTMLTableRowElement, name: string, type: string): HTMLInputElement {
        const input = document.createElement("input");
        input.name = name;
        input.type = type;
        const cell = row.insertCell();
        cell.className = "column";
        cell.append(input);
        return input;
    }
}
