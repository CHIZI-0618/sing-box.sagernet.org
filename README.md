# sing-box eBPF documentation

[Documentation](https://chizi-0618.github.io/sing-box.sagernet.org/) for
[sing-box with the eBPF inbound](https://github.com/CHIZI-0618/sing-box/tree/ebpf-inbound).
This fork publishes English and Simplified Chinese only. Other translation
sources are retained for upstream synchronization.

For the standard build, see [SagerNet/sing-box](https://github.com/SagerNet/sing-box)
and the [official documentation](https://sing-box.sagernet.org).

## eBPF documentation in this fork

- [Setup](content/docs/manual/misc/ebpf.mdx) · [配置示例](content/translations/manual/misc/ebpf.zh-Hans.mdx)
- [Inbound reference](content/docs/configuration/inbound/ebpf.mdx) · [入站配置](content/translations/configuration/inbound/ebpf.zh-Hans.mdx)
- [Kernel requirements](content/docs/manual/misc/ebpf-kernel-requirements.mdx) · [Troubleshooting](content/docs/manual/misc/ebpf-troubleshooting.mdx)

The site uses the upstream submodule for upstream content. The checked-in
`schema.json` comes from the [eBPF branch](https://github.com/CHIZI-0618/sing-box/tree/ebpf-inbound).
Use that branch in a sibling `../sing-box` checkout. Record its revision.
When refreshing the schema, run the producer's `make schema` with its
`release/DEFAULT_BUILD_TAGS_OTHERS` plus `with_ebpf` and review the diff
before copying `docs/schema.json` here.

## Build and verify

Use Bun 1.4.5, Python 3.10+, Node.js 22+ and Chrome on Linux. Set `CHROME_BIN`
to a Chromium executable if Chrome is unavailable. Initialize the submodule
with `git submodule update --init sing-box`. Run the following from the site root.

```sh
bun install --frozen-lockfile
bun run types:check
bun run build
bun run check:site
cmp ../sing-box/docs/schema.json schema.json
(cd ../sing-box && go build -mod=readonly -tags with_ebpf -o sing-box ./cmd/sing-box)
python3 scripts/check-ebpf.py ../sing-box/sing-box
```

Keep the first JSON block of the reference a complete inbound and the
second a local mark option. All JSON blocks in the setup guide are complete
configurations. The check wraps only the two reference fragments, compares
the English and Simplified Chinese examples, and runs `sing-box check`.
It also checks rendered field anchors, page links, navigation and search in
both published languages. Upstream structure blocks can still use placeholders.

## Deployment

`bun run dev` serves the site locally. The default build uses the root path.
To reproduce a project site, keep the same `SITE_URL` for the build and checks.

```sh
export SITE_URL=https://example.org/docs-preview/
bun run build
bun run check:site
python3 scripts/check-ebpf.py ../sing-box/sing-box
```

The Pages workflow reads the public URL from `actions/configure-pages`.
Internal routes in navigation and search stay relative to the site root.
Static HTML and the browser router add the deployment path when creating
public links. The configuration examples use the published Schema URL.
The Schema itself stays identical to the producer output.

`check:site` verifies links, anchors, sitemap, search and navigation, then
runs Chromium against local artifacts. To verify a deployment, set `SITE_URL`
to its public URL and run `node scripts/check-browser.mjs --live`.

Documentation CI runs independently of GitHub Pages. The deployment workflow
requires Pages to be enabled. Configuration checks do not attach hooks or
establish device compatibility.
