import type { Setting } from "./setting";

export default class Settings {
  /** Uses the options table body as the editable list of rules. */
  constructor(private readonly body: HTMLTableSectionElement) {}

  /** Renders a saved rule or adds a blank, disabled plain-text rule. */
  addRow(setting: Setting = { before: "", after: "", enabled: false, useRegex: false }): void {
    const row = this.body.insertRow();

    const before = this.addInput(row, "before", "text");
    before.className = "before";
    before.value = setting.before;

    const after = this.addInput(row, "after", "text");
    after.value = setting.after;
    const useRegex = this.addInput(row, "useRegex", "checkbox");
    // Rules saved before the Regex option have no useRegex value. Keep the checkbox on
    // for those rules after an upgrade because they originally used regex.
    useRegex.checked = setting.useRegex !== false;
    useRegex.setAttribute("aria-label", "Use regular expression");
    /** Clears the previous regex error when the pattern or mode changes. */
    const clearError = () => before.setCustomValidity("");
    before.addEventListener("input", clearError);
    useRegex.addEventListener("change", clearError);
    const auto = this.addInput(row, "auto", "checkbox");
    auto.checked = setting.auto === true;
    auto.setAttribute("aria-label", "Replace automatically");
    this.addInput(row, "enabled", "checkbox").checked = setting.enabled;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "delete";
    button.textContent = "Remove";
    // Remove the row from the form; the change is persisted only on Save.
    button.addEventListener("click", () => row.remove());
    row.insertCell().append(button);
  }

  /** Validates regex rules before saving. Returns false when an input is invalid. */
  async save(): Promise<boolean> {
    for (const row of this.body.rows) {
      const before = row.querySelector<HTMLInputElement>('[name="before"]')!;
      const useRegex = row.querySelector<HTMLInputElement>('[name="useRegex"]')!.checked;
      before.setCustomValidity("");
      if (useRegex) {
        try {
          new RegExp(before.value);
        } catch {
          before.setCustomValidity("Enter a valid regular expression or turn off Regex.");
          before.reportValidity();
          return false;
        }
      }
    }

    const settings = Array.from(this.body.rows, (row): Setting => ({
      before: row.querySelector<HTMLInputElement>('[name="before"]')!.value,
      after: row.querySelector<HTMLInputElement>('[name="after"]')!.value,
      useRegex: row.querySelector<HTMLInputElement>('[name="useRegex"]')!.checked,
      auto: row.querySelector<HTMLInputElement>('[name="auto"]')!.checked,
      enabled: row.querySelector<HTMLInputElement>('[name="enabled"]')!.checked,
    }));
    await chrome.storage.sync.set({ settings });
    return true;
  }

  /** Appends a named field in its own table cell and returns it for initialization. */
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
