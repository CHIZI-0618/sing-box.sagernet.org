import { readPage, original } from "./content";
import { mkdir, writeFile } from "node:fs/promises";
import { renderToStaticMarkup } from "react-dom/server";
import { llms } from "fumadocs-core/source";
import Mermaid from "../components/mermaid";
import { i18n } from "../lib/i18n";
import labels from "../lib/labels.json";
import { createLocaleLoader } from "./navigation";
import { hasTranslation, languagesWithHome } from "../lib/navigation";
import type { ArticleData, LocaleData } from "../lib/articles";
import { renderMarkdown, resolveLinks } from "./markdown";
import { translations } from "./translations";
import pages from "../.source/locales/pages.json";
import { pageHTML } from "./html";

function diagram(chart: string) {
  return renderToStaticMarkup(<Mermaid chart={chart} />);
}

function pack(out: string, name: string, content: LocaleData | ArticleData) {
  return writeFile(
    `${out}/${name}.bin`,
    Bun.gzipSync(JSON.stringify(content), { level: 9 }),
  );
}

export async function renderLocale(out: string, lang: string) {
  const strings = { ...labels.en, ...labels[lang as keyof typeof labels] };
  const files = pages.map(({ path, slugs, title }) => {
    const base = { type: "page" as const, path, locale: lang };
    if (!hasTranslation(slugs, lang))
      return {
        ...base,
        data: {
          title: strings[title as keyof typeof strings] ?? title,
          markdown: "",
        },
      };
    const english =
      lang === i18n.defaultLanguage ||
      (!slugs.length && !languagesWithHome.has(lang));
    const file = english
      ? original(path)
      : "content/translations/" + path.replace(/\.(mdx?)$/, "." + lang + ".$1");
    return { ...base, data: readPage(file) };
  });
  const source = createLocaleLoader(lang, files, strings);
  const aliases = new Map<string, string>();
  const articles = source
    .getPages(lang)
    .filter((page) => hasTranslation(page.slugs, lang))
    .map((page) => ({
      page,
      html: renderMarkdown(page.data.markdown, page.url, aliases, diagram),
    }));
  const locale: LocaleData = {
    tree: source.getPageTree(lang),
    labels: strings,
    ui: translations.get(lang),
    articles: {},
  };
  await mkdir(out + "/" + lang, { recursive: true });
  await Promise.all(
    articles.map(async ({ page, html }) => {
      const { url, data, slugs } = page;
      const article: ArticleData = {
        title: data.title,
        full: data.full,
        description: slugs.length
          ? data.description
          : strings["The universal proxy platform."],
        html: resolveLinks(html, lang, aliases),
      };
      const key = slugs.join("/");
      const dir = out + url;
      if (key === "changelog") await pack(out + "/" + lang, key, article);
      else locale.articles[key] = article;
      await mkdir(dir, { recursive: true });
      await writeFile(dir + "/index.html", pageHTML(lang, url, article));
    }),
  );
  await pack(out + "/" + lang, "docs", locale);
  if (lang === i18n.defaultLanguage) {
    const docs = llms(source, {
      renderPage: (page) =>
        "# " +
        page.data.title +
        " (" +
        page.url +
        ")\n\n" +
        page.data.markdown.trim(),
    });
    await writeFile(out + "/llms.txt", docs.index(lang));
    await writeFile(out + "/llms-full.txt", await docs.full(lang));
  }
  return articles.map(({ page }) => page.url + "/");
}
