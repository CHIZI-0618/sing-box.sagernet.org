import { watch, watchFile } from "node:fs";
import { join, normalize } from "node:path";
import { parseArgs } from "node:util";
import { basePath, publicPath, routePath } from "../lib/shared";
import { schema } from "./content";

const { values } = parseArgs({
  options: { port: { type: "string", short: "p" } },
});
const reloadPath = publicPath("/_reload");
const reload = `<script>
new WebSocket("ws://" + location.host + ${JSON.stringify(reloadPath)}).onmessage = () => location.reload();
</script>`;

const server = Bun.serve({
  hostname: "127.0.0.1",
  port: values.port ?? process.env.PORT ?? 3000,
  websocket: {
    open(socket) {
      socket.subscribe("reload");
    },
  },
  async fetch(request, server) {
    const url = new URL(request.url);
    if (basePath && (url.pathname === "/" || url.pathname === basePath)) {
      url.pathname = publicPath("/");
      return Response.redirect(url, 308);
    }
    if (!url.pathname.startsWith(basePath + "/"))
      return new Response(null, { status: 404 });
    if (url.pathname === reloadPath && server.upgrade(request)) return;
    if (pending) {
      server.timeout(request, 0);
      await pending;
    }
    const path = join(
      "out",
      normalize(decodeURIComponent(routePath(url.pathname))),
    );
    let file = Bun.file(
      url.pathname.endsWith("/") ? join(path, "index.html") : path,
    );
    let status = 200;
    if (!(await file.exists())) {
      if (await Bun.file(join(path, "index.html")).exists()) {
        url.pathname += "/";
        return Response.redirect(url, 308);
      }
      file = Bun.file("out/404.html");
      status = 404;
    }
    return new Response(
      file.type.startsWith("text/html") ? (await file.text()) + reload : file,
      {
        status,
        headers: { "Content-Type": file.type, "Cache-Control": "no-store" },
      },
    );
  },
});

let dirty = false;
let timer: Timer;
let pending: Promise<void> | undefined;

async function build() {
  do {
    dirty = false;
    const code = await Bun.spawn(["bun", "run", "build"], {
      env: { ...process.env, SITE_URL: server.url.origin + basePath },
      stdout: "inherit",
      stderr: "inherit",
    }).exited;
    if (!code && !dirty) server.publish("reload", "reload");
  } while (dirty);
  pending = undefined;
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    dirty = true;
    pending ??= build();
  }, 100);
}

for (const dir of [
  "app",
  "assets",
  "components",
  "content",
  "installation",
  "lib",
  "scripts",
]) {
  watch(dir, { recursive: true }, schedule);
}
for (const path of [
  "changelog.md",
  schema,
  "package.json",
  "tsconfig.json",
  "bun.lock",
]) {
  watchFile(path, { interval: 500 }, (now, prev) => {
    if (now.mtimeMs !== prev.mtimeMs) schedule();
  });
}
await (pending = build());
console.log(server.url.href + basePath.slice(1));
