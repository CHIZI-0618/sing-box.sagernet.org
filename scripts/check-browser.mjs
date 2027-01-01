import assert from "node:assert/strict";
import { stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { chromium } from "playwright-core";

const site = (process.env.SITE_URL || "http://localhost:3000").replace(
  /\/+$/,
  "",
);
const prefix = new URL(site).pathname.replace(/\/$/, "");
const root = resolve("out");
const live = process.argv.includes("--live");
const browser = await chromium.launch({
  ...(process.env.CHROME_BIN
    ? { executablePath: process.env.CHROME_BIN }
    : { channel: "chrome" }),
});
const errors = [];
async function openPage(options) {
  const page = await browser.newPage(options);
  page.setDefaultTimeout(15000);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400 && !response.url().includes("/fr/docs/"))
      errors.push(response.status() + " " + response.url());
  });
  if (!live) {
    // Serve the artifact at its real public paths, without a fallback to index.html.
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (!url.href.startsWith(site + "/")) {
        errors.push("Outside deployment: " + url.href);
        return route.abort();
      }
      const relative = decodeURIComponent(url.pathname.slice(prefix.length));
      let file = resolve(root, "." + relative);
      if (file !== root && !file.startsWith(root + sep)) return route.abort();
      const info = await stat(file).catch(() => null);
      if (!info) return route.fulfill({ status: 404, path: "out/404.html" });
      if (info.isDirectory()) file = resolve(file, "index.html");
      return route.fulfill({ path: file });
    });
  }
  return page;
}

try {
  const ref = "/docs/configuration/inbound/ebpf/";
  const page = await openPage({ locale: "zh-CN" });
  await page.goto(site + "/");
  await page.waitForURL(site + "/zh-Hans/docs/");
  await page.locator('button[aria-label="选择语言"]:visible').first().waitFor();
  await page.goto(site + "/zh-Hans/docs/manual/misc/ebpf/");
  await page.locator("nav.static-nav").waitFor({ state: "detached" });
  await page.getByText("local.cgroup_path", { exact: true }).first().click();
  await page.waitForURL(site + "/zh-Hans" + ref + "#localcgroup_path");
  await page.locator("#localcgroup_path").waitFor();
  await page.goto(site + "/zh-Hans" + ref + "?test=1#localcgroup_path");
  await page.reload();
  await page.locator('button[aria-label="选择语言"]:visible').first().click();
  await page.getByText("English", { exact: true }).first().click();
  await page.waitForURL(site + "/en" + ref + "?test=1#localcgroup_path");
  await page.locator('html[lang="en"] #localcgroup_path').waitFor();
  assert.equal(
    await page.locator('link[rel="canonical"]').getAttribute("href"),
    site + "/en" + ref,
  );
  await page.goto(site + "/en/docs/");
  await page.locator("nav.static-nav").waitFor({ state: "detached" });
  await page
    .getByRole("button", { name: /Search/i })
    .first()
    .click();
  await page.getByRole("combobox").fill("eBPF");
  await page.getByRole("option").first().waitFor();
  await page.keyboard.press("Enter");
  await page.waitForURL(
    (url) =>
      url.pathname.includes("/en/docs/") && url.pathname.includes("ebpf"),
  );
  await page.locator("html[lang=en] h1").first().waitFor();
  await page.goto(site + "/configuration/dns/?sample=1#timeout_1");
  await page.waitForURL(
    site + "/en/docs/configuration/dns/?sample=1#timeout-1",
  );
  await page.goto(site + "/fr/docs/configuration/inbound/ebpf/");
  await page.waitForURL(site + "/en" + ref);
  await page.setViewportSize({ width: 360, height: 850 });
  await page.goto(site + "/zh-Hans" + ref);
  await page.locator("nav.static-nav").waitFor({ state: "detached" });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  const plain = await openPage({ javaScriptEnabled: false });
  await plain.goto(site + "/en" + ref);
  await plain.locator("nav.static-nav a").nth(1).click();
  await plain.locator('a[href$="/zh-Hans/docs/"]').first().click();
  await plain.waitForURL(site + "/zh-Hans/docs/");
  assert.deepEqual(errors, []);
  console.log(
    "Verified navigation, language, search, redirects, mobile and static pages at",
    site,
  );
} finally {
  await browser.close();
}
