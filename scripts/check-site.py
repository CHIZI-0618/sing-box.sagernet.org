"""Check public links and internal routes in a built documentation site."""
import gzip
import json
import os
import re
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

out = Path("out")
site = (os.getenv("SITE_URL") or "http://localhost:3000").rstrip("/")
base = urlsplit(site)
languages = {"en", "zh-Hans"}
errors = []


def check(ok, message):
    if not ok:
        errors.append(message)


class Page(HTMLParser):
    def __init__(self, file):
        super().__init__()
        self.ids = set()
        self.links = []
        self.canonical = None
        self.feed(file.read_text())
        self.close()

    def handle_starttag(self, tag, attrs):
        attr = dict(attrs)
        if "id" in attr:
            self.ids.add(attr["id"])
        if attr.get("rel") == "canonical":
            self.canonical = attr["href"]
        for key in ("href", "src"):
            if attr.get(key):
                self.links.append(attr[key])


pages = {file: Page(file) for file in out.rglob("*.html")}


def target(source, href):
    url = urlsplit(urljoin(source, href))
    if url.netloc != base.netloc or url.scheme not in ("http", "https"):
        return
    label = f"{source}: {href}"
    if not url.path.startswith(base.path + "/"):
        errors.append("Outside deployment path " + label)
        return
    path = out / unquote(url.path[len(base.path) + 1:])
    if path.is_dir():
        path /= "index.html"
    check(path.is_file(), "Missing target " + label)
    if url.fragment and path in pages:
        check(unquote(url.fragment) in pages[path].ids, "Missing anchor " + label)


def routes(node):
    if "url" in node:
        yield node["url"]
    if "index" in node:
        yield from routes(node["index"])
    for child in node.get("children", []):
        yield from routes(child)


documents = set()
for file, page in pages.items():
    path = "/" + file.relative_to(out).as_posix().removesuffix("index.html")
    source = site + path
    for link in page.links:
        target(source, link)
    if path.startswith(("/en/", "/zh-Hans/")):
        check(page.canonical == source, f"{file}: wrong canonical {page.canonical}")
        if "/docs/" in path:
            documents.add(path.rstrip("/"))

check({p.parent.name for p in out.glob("*/docs")} == languages,
      "Unexpected published languages")
sitemap = ET.parse(out / "sitemap.xml").findall(".//{*}loc")
check({node.text for node in sitemap} == {site + path + "/" for path in documents},
      "Sitemap does not match published documents")

check((out / "schema.json").read_bytes() == Path("schema.json").read_bytes(),
      "Published schema differs from the checked-in schema")
inventory = json.loads(Path(".source/locales/pages.json").read_text())
english = {("/en/docs/" + entry["key"]).rstrip("/") for entry in inventory}
check(english == {path for path in documents if path.startswith("/en/")},
      "English site does not match the source inventory")

for lang in languages:
    root = out / lang
    for slug in ("configuration", "configuration/schema"):
        file = root / "docs" / slug / "index.html"
        check(f'&quot;$schema&quot;: &quot;{site}/schema.json&quot;' in file.read_text(),
              f"{file}: incorrect schema example")
    nav = json.loads((root / "navigation.json").read_text())
    search = json.loads(gzip.decompress((root / "search.bin").read_bytes()))
    expected = set()
    for doc in english:
        local = "/" + lang + doc[3:]
        expected.add(local if local in documents else doc)
    for kind, urls in (("navigation", set(routes(nav["tree"]))),
                       ("search", {p["url"] for p in search})):
        check(urls == expected, f"{lang} {kind}: unexpected or missing routes {urls ^ expected}")

for file in ("llms.txt", "llms-full.txt"):
    text = (out / file).read_text()
    check("](/" not in text, f"{file}: relative links")
    for link in re.findall(r"\]\((https?://[^)]+)\)", text):
        target(site + "/" + file, link)

if errors:
    raise SystemExit(f"{len(errors)} site errors\n" + "\n".join(errors[:20]))
print(f"Verified {len(documents)} documents and {len(pages)} HTML files at {site}")
