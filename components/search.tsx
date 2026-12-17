"use client";

import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
  type SharedProps,
} from "fumadocs-ui/components/dialog/search";
import { experimental_useSearch as useSearch } from "fumadocs-core/search/client";
import { useMemo } from "react";
import type { ArticleData } from "@/lib/articles";

interface SearchProps extends SharedProps {
  lang: string;
  getArticles: () => Promise<Record<string, ArticleData>>;
}

export default function DefaultSearchDialog({
  lang,
  getArticles,
  ...props
}: SearchProps) {
  const run = useMemo(() => {
    async function load() {
      const [{ createSearch }, articles] = await Promise.all([
        import("@/lib/search"),
        getArticles(),
      ]);
      return createSearch(lang, articles);
    }
    let index: ReturnType<typeof load> | undefined;
    return async (query: string) => {
      index ??= load().catch((error) => {
        index = undefined;
        throw error;
      });
      return (await index).search(query);
    };
  }, [lang, getArticles]);
  const search = useSearch(run);

  return (
    <SearchDialog {...search} {...props}>
      <SearchDialogOverlay />
      <SearchDialogContent>
        <SearchDialogHeader>
          <SearchDialogIcon />
          <SearchDialogInput />
          <SearchDialogClose />
        </SearchDialogHeader>
        <SearchDialogList />
      </SearchDialogContent>
    </SearchDialog>
  );
}
