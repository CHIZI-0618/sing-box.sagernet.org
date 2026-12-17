import type { ArticleData, LocaleData } from "./articles";
import type { Label } from "./labels";

async function unpack<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  const json = response.body!.pipeThrough(new DecompressionStream("gzip"));
  return new Response(json).json();
}

async function loadLocale(lang: string) {
  const data = await unpack<LocaleData>(`/${lang}/docs.bin`);
  const label = (key: Label) => data.labels[key];
  const getArticles = async () => {
    if (!data.articles.changelog) {
      data.articles.changelog = await unpack<ArticleData>(
        `/${lang}/changelog.bin`,
      );
    }
    return data.articles;
  };
  return { ...data, lang, label, getArticles };
}

const cache = new Map<string, ReturnType<typeof loadLocale>>();

export async function loadPage(lang: string, slug: string) {
  let bundle = cache.get(lang);
  if (!bundle) {
    bundle = loadLocale(lang);
    cache.set(lang, bundle);
  }
  const locale = await bundle;
  const articles =
    slug === "changelog" ? await locale.getArticles() : locale.articles;
  return { locale, article: articles[slug], slug };
}
