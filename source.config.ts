import { defineConfig } from "fumadocs-mdx/config";
import type { Root } from "hast";
import { formatConfiguration } from "./lib/configuration";
import { label } from "./lib/labels";

export default defineConfig({
  mdxOptions: {
    rehypePlugins: (plugins) => [
      ...plugins,
      () => (tree: Root, file) => {
        if (!file.path.replaceAll("\\", "/").includes("/configuration/"))
          return;
        const lang = file.basename?.match(/\.([^.]+)\.mdx$/)?.[1] ?? "en";
        formatConfiguration(tree, (key) => label(lang, key));
      },
    ],
  },
});
