import { slug } from "github-slugger";
import { direction } from "../lib/i18n";
import { excerpt, type ArticleData } from "../lib/articles";
import { appName, assetUrl, basePath, publicPath, site } from "../lib/shared";

// Prefix only URL attributes in the static output. Keep article data, code
// examples and router links independent of the deployment directory.
export function publicHTML(html: string) {
  if (!basePath) return html;
  const rewriter = new HTMLRewriter();
  for (const [selector, attr] of [
    ["a[href]", "href"],
    ["img[src],source[src]", "src"],
  ]) {
    rewriter.on(selector, {
      element(el) {
        const path = el.getAttribute(attr)!;
        if (path.startsWith("/") && !path.startsWith("//"))
          el.setAttribute(attr, publicPath(path));
      },
    });
  }
  return rewriter.transform(html);
}

export function pageHTML(
  lang: string,
  url: string,
  article: ArticleData,
  navigation: string,
  home: boolean,
) {
  const title = Bun.escapeHTML(article.title);
  const id = Bun.escapeHTML(slug(article.title));
  const heading = article.html.includes(`id="${id}"`)
    ? `<h1>${title}</h1>`
    : `<h1 id="${id}">${title}</h1>`;
  const description = article.description
    ? `<p>${Bun.escapeHTML(article.description)}</p>`
    : "";
  return publicHTML(`<!doctype html>
<html lang="${lang}" dir="${direction(lang)}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · ${appName}</title>
<meta name="description" content="${Bun.escapeHTML(excerpt(article))}">
<link rel="canonical" href="${site}${url}/">
<link rel="icon" href="${assetUrl("/icon.svg")}">
<link rel="stylesheet" href="${assetUrl("/assets/app.css")}">
<script type="module" src="${assetUrl("/assets/app.js")}"></script>
<body class="flex flex-col min-h-screen">
${navigation}
<!--email_off-->
<main>
${home ? "" : heading + description}
<article class="prose"${article.full ? " data-full" : ""}>${article.html}</article>
</main>
<!--/email_off-->
</body>
</html>`);
}
