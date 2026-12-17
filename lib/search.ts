import { tableRowToStructuredData } from "fumadocs-core/search";
import {
  initAdvancedSearch,
  type AdvancedIndex,
} from "fumadocs-core/search/server";
import type { ArticleData } from "./articles";
import { pageUrl } from "./navigation";

function cells(row: HTMLTableRowElement) {
  return Array.from(row.cells, (cell) => cell.textContent.trim());
}

function structure(html: string) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const data: AdvancedIndex["structuredData"] = { headings: [], contents: [] };
  let heading: string | undefined;
  let tables = 0;
  for (const block of template.content.querySelectorAll(
    "h1,h2,h3,h4,h5,h6,p:not(li p),li,table",
  )) {
    if (block instanceof HTMLTableElement) {
      const table = "table-" + ++tables;
      const header = block.tHead ? cells(block.tHead.rows[0]) : undefined;
      for (const body of block.tBodies) {
        for (const row of body.rows) {
          data.contents.push(
            tableRowToStructuredData({
              heading,
              table,
              header,
              row: cells(row),
            }),
          );
        }
      }
    } else if (block instanceof HTMLHeadingElement) {
      heading = block.id;
      data.headings.push({ id: heading, content: block.textContent.trim() });
    } else {
      if (block.localName === "li")
        for (const list of block.querySelectorAll("ul,ol")) list.remove();
      const content = block.textContent.trim();
      if (content) data.contents.push({ heading, content });
    }
  }
  return data;
}

export function createSearch(
  lang: string,
  articles: Record<string, ArticleData>,
) {
  const indexes = Object.entries(articles).map(([slug, article]) => {
    const url = pageUrl(slug.split("/"), lang);
    return {
      id: url,
      url,
      title: article.title,
      description: article.description,
      structuredData: structure(article.html),
    };
  });
  return initAdvancedSearch({ indexes });
}
