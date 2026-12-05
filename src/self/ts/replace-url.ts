import type { Setting } from "./setting";

/** Applies enabled rules in order, replacing the first match per rule. */
export function replaceUrl(url: string, settings: readonly Setting[]): string {
  let newUrl = url;

  for (const setting of settings) {
    if (setting.enabled !== true) continue;

    // A missing useRegex keeps the regex behavior of rules saved before the upgrade.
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

  return newUrl;
}
