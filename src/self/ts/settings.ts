import type { Setting } from "./setting";

export default class Settings {
    constructor(private readonly body: HTMLTableSectionElement) {}

    addRow(setting: Setting = { before: "", after: "", enabled: false }): void {
        const row = this.body.insertRow();

        const before = this.addInput(row, "before", "text");
        before.className = "before";
        before.value = setting.before;

        const after = this.addInput(row, "after", "text");
        after.value = setting.after;
        this.addInput(row, "enabled", "checkbox").checked = setting.enabled;

        const button = document.createElement("button");
        button.type = "button";
        button.className = "delete";
        button.textContent = "Delete";
        button.addEventListener("click", () => row.remove());
        row.insertCell().append(button);
    }

    save(): void {
        const settings = Array.from(this.body.rows, (row): Setting => ({
            before: row.querySelector<HTMLInputElement>('[name="before"]')!.value,
            after: row.querySelector<HTMLInputElement>('[name="after"]')!.value,
            enabled: row.querySelector<HTMLInputElement>('[name="enabled"]')!.checked,
        }));
        chrome.storage.sync.set({ settings });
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
