import { slug as headingId } from "github-slugger";
import { useMemo } from "react";
import { decodeHTML } from "entities";
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
} from "fumadocs-ui/layouts/notebook/page";
import { Home } from "./home";
import { StaticBody } from "./static-body";
import type { ArticleData } from "@/lib/articles";
import type { Label } from "@/lib/labels";

export function Article({
  lang,
  slug,
  article,
  label,
}: {
  lang: string;
  slug: string[];
  article: ArticleData;
  label: (key: Label) => string;
}) {
  const toc = useMemo(
    () =>
      Array.from(
        article.html.matchAll(/<h(\d) id="([^"]+)">([\s\S]*?)<\/h\1>/g),
        ([, depth, id, text]) => ({
          depth: Number(depth),
          url: "#" + decodeHTML(id),
          title: decodeHTML(text.replace(/<[^>]*>/g, "")),
        }),
      ),
    [article],
  );
  const home = slug.length === 0;
  const configuration = slug[0] === "configuration";
  const titleId = headingId(article.title);
  return (
    <DocsPage
      toc={toc}
      full={article.full}
      breadcrumb={{ enabled: !home }}
      footer={{ enabled: !home }}
    >
      {home ? (
        <Home lang={lang} label={label} />
      ) : (
        <>
          <DocsTitle
            id={
              toc.some((item) => item.url === "#" + titleId)
                ? undefined
                : titleId
            }
          >
            {article.title}
          </DocsTitle>
          <DocsDescription>{article.description}</DocsDescription>
        </>
      )}
      <DocsBody className={configuration ? "configuration" : undefined}>
        <StaticBody
          html={article.html}
          label={label}
          configuration={configuration}
        />
      </DocsBody>
    </DocsPage>
  );
}
