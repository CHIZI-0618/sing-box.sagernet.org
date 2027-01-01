import { defineI18n } from "fumadocs-core/i18n";

// Keep the upstream translation catalog intact. Only publish these locales.
const languages = ["en", "zh-Hans"];

export const i18n = defineI18n({ defaultLanguage: "en", languages });

export function direction(lang: string) {
  return ["ar", "fa", "he", "ur"].includes(lang) ? "rtl" : "ltr";
}
