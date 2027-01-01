import { i18n } from "./i18n";

export const browserLanguage = `
const supported = ${JSON.stringify(i18n.languages)};
function match(tag) {
  try {
    const { language } = new Intl.Locale(tag);
    if (language === "zh" || language === "yue") return "zh-Hans";
    if (supported.includes(language)) return language;
  } catch { return undefined; }
}
const preferred = (navigator.languages ?? [navigator.language]).map(match).find(Boolean) ?? ${JSON.stringify(i18n.defaultLanguage)};
`;
