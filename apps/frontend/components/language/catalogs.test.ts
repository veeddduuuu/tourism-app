import assert from "node:assert/strict";
import test from "node:test";
import { LANGUAGE_REGISTRY } from "@aaroh/shared";
import navigation from "./catalogs.json";
import onboarding from "./onboarding.json";
import screens from "./screens.json";
import translation from "./translate.json";

const languageCodes = LANGUAGE_REGISTRY.map(({ code }) => code).sort();

test("bundled UI catalogs cover English and all 22 Scheduled Languages", () => {
  const catalogs: Record<string, Record<string, Record<string, string>>> = { navigation, onboarding, translation, screens };
  for (const [name, catalog] of Object.entries(catalogs)) {
    assert.deepEqual(Object.keys(catalog).sort(), languageCodes, name);
    const messages = Object.keys(catalog.en).sort();
    for (const [locale, values] of Object.entries(catalog)) {
      assert.deepEqual(Object.keys(values).sort(), messages, `${name}/${locale}`);
      for (const [message, value] of Object.entries(values)) {
        assert.ok(value.trim() && !/^[#\s.।۔]+$/u.test(value), `${name}/${locale}/${message}`);
      }
    }
  }
});
