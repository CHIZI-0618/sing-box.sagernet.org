export const appName = "sing-box eBPF";
export const docsRoute = "/docs";
export const upstreamSite = "https://sing-box.sagernet.org";
const deployment = new URL(process.env.SITE_URL || "http://localhost:3000");
if (
  !["http:", "https:"].includes(deployment.protocol) ||
  deployment.search ||
  deployment.hash ||
  deployment.username ||
  deployment.password
)
  throw new Error("SITE_URL must be an HTTP(S) origin with an optional path");
export const basePath = deployment.pathname.replace(/\/+$/, "");
export const site = deployment.origin + basePath;

// Internal routes and file names never carry the deployment prefix.
export function publicPath(route: string) {
  return basePath + route;
}

export function routePath(path: string) {
  if (path === basePath) return "/";
  if (!path.startsWith(basePath + "/"))
    throw new Error("Outside site: " + path);
  return path.slice(basePath.length);
}

export const gitConfig = {
  user: "CHIZI-0618",
  repo: "sing-box",
  branch: "ebpf-inbound",
};

const revision = process.env.GITHUB_SHA?.slice(0, 12);

export function assetUrl(path: string) {
  const url = publicPath(path);
  return revision ? `${url}?v=${revision}` : url;
}
