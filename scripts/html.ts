import { direction } from "../lib/i18n";
import { excerpt, type ArticleData } from "../lib/articles";
import { appName, site } from "../lib/shared";

export function pageHTML(lang: string, url: string, article: ArticleData) {
  return `<!doctype html>
<html lang="${lang}" dir="${direction(lang)}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${Bun.escapeHTML(article.title)} · ${appName}</title>
<meta name="description" content="${Bun.escapeHTML(excerpt(article))}">
<link rel="canonical" href="${site}${url}/">
<link rel="icon" href="/icon.svg">
<link rel="stylesheet" href="/assets/app.css">
<script type="module" src="/assets/app.js"></script>
<body class="flex flex-col min-h-screen"></body>
</html>`;
}
