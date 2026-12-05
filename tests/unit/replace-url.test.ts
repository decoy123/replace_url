import { describe, expect, it } from "vite-plus/test";
import { replaceUrl } from "../../src/self/ts/replace-url";

const origin = "https://example.com";

describe("replaceUrl", () => {
  it("leaves the URL unchanged with no rules", () => {
    expect(replaceUrl(origin + "/en/sale", [])).toBe(origin + "/en/sale");
  });

  it("leaves the URL unchanged when no enabled rule matches", () => {
    expect(
      replaceUrl(origin + "/en/sale", [
        { before: "/en/", after: "/ja/", enabled: false, useRegex: false },
        { before: "/de/", after: "/ja/", enabled: true, useRegex: false },
      ]),
    ).toBe(origin + "/en/sale");
  });

  it("treats regex metacharacters in plain-text searches literally", () => {
    expect(
      replaceUrl(origin + "/oldX1/old.1/", [
        { before: "/old.1/", after: "/new/", enabled: true, useRegex: false },
      ]),
    ).toBe(origin + "/oldX1/new/");
  });

  it("inserts dollar signs literally and replaces only the first plain-text match", () => {
    expect(
      replaceUrl(origin + "/old/old", [
        { before: "/old", after: "/new$1", enabled: true, useRegex: false },
      ]),
    ).toBe(origin + "/new$1/old");
  });

  it("uses capture groups when regex is enabled", () => {
    expect(
      replaceUrl(origin + "/v42/install", [
        { before: "/v([0-9]+)/", after: "/latest-$1/", enabled: true, useRegex: true },
      ]),
    ).toBe(origin + "/latest-42/install");
  });

  it("keeps regex behavior for rules saved without a useRegex value", () => {
    expect(
      replaceUrl(origin + "/v42/install", [
        { before: "/v([0-9]+)/", after: "/latest-$1/", enabled: true },
      ]),
    ).toBe(origin + "/latest-42/install");
  });

  it("skips a malformed regex and still applies the rules after it", () => {
    expect(
      replaceUrl(origin + "/en/sale", [
        { before: "[", after: "invalid", enabled: true },
        { before: "/en/", after: "/ja/", enabled: true, useRegex: false },
      ]),
    ).toBe(origin + "/ja/sale");
  });

  it("applies rules in order, using the URL produced by the previous rule", () => {
    expect(
      replaceUrl(origin + "/en/v2/install", [
        { before: "/en/", after: "/ja/", enabled: true, useRegex: false },
        { before: "/ja/v([0-9]+)/", after: "/ja/latest-$1/", enabled: true, useRegex: true },
      ]),
    ).toBe(origin + "/ja/latest-2/install");
  });
});
