"""Validate the eBPF reference, guide and rendered site against a sing-box build."""
import argparse
import gzip
import json
import os
import re
import subprocess
import tempfile
from functools import lru_cache
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit


base_path = urlsplit(os.getenv("SITE_URL", "")).path.rstrip("/")


def require(ok, message):
    if not ok:
        raise SystemExit(message)


@lru_cache(None)
def page(url):
    path = Path("out") / url.strip("/") / "index.html"
    require(path.is_file(), f"Missing rendered page {url}")
    return path.read_text()


def check_links(url, dedicated):
    body = page(url).split("<h1", 1)[-1]
    for href in re.findall(r'href="([^"]+)"', body):
        if not dedicated and "ebpf" not in href:
            continue
        if not href.startswith(("/", "#")):
            continue
        if href.startswith("/"):
            require(href.startswith(base_path + "/"), f"{url}: outside site {href}")
            href = href[len(base_path):]
        link = urlsplit(urljoin(url, href))
        dest = page(link.path)
        if link.fragment:
            require(f'id="{unquote(link.fragment)}"' in dest, f"{url}: broken anchor {href}")


def examples(path):
    return [json.loads(block) for block in re.findall(
        r"^`{3}json\n(.*?)^`{3}$", path.read_text(), re.M | re.S
    )]


def check_config(binary, config, label):
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp) / "config.json"
        path.write_text(json.dumps(config))
        result = subprocess.run([binary, "check", "-c", path], capture_output=True, text=True)
        require(result.returncode == 0, f"{label}: {result.stderr}{result.stdout}")


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("binary", type=Path, help="Linux sing-box built with with_ebpf")
args = parser.parse_args()
schema = Path("schema.json").read_bytes()
require(schema == Path("out/schema.json").read_bytes(), "Published schema differs from schema.json")
defs = json.loads(schema)["$defs"]
inbound, = [item for item in defs["Inbound"]["oneOf"]
            if item.get("properties", {}).get("type", {}).get("const") == "ebpf"]
fields = set(inbound["properties"]) - {"type", "tag"}
for prefix, name in [("local", "EBPFLocalOptions"), ("shared", "EBPFSharedOptions"),
                     ("local.bypass_mark", "EBPFMarkMatch")]:
    fields.update(prefix + "." + key for key in defs[name]["properties"])

reference = "configuration/inbound/ebpf"
guide = "manual/misc/ebpf"
dedicated = [reference, guide, guide + "-kernel-requirements", guide + "-troubleshooting"]
related = ["configuration/inbound", "configuration/service/api", "configuration/shared/pre-match",
           "configuration/route/rule_action", "installation/build-from-source"]
samples = {}
for lang, folder, suffix in [("en", "docs", ""), ("zh-Hans", "translations", ".zh-Hans")]:
    root = Path("content") / folder
    ref = root / (reference + suffix + ".mdx")
    headings = re.findall(r"^#### (.+)$", ref.read_text(), re.M)
    require(set(headings) == fields and len(headings) == len(fields),
            f"{ref}: duplicate or mismatched fields {sorted(set(headings) ^ fields)}")
    base = f"/{lang}/docs/"
    html = page(base + reference + "/")
    previous = ("data-planes", "static-pre-match", "diagnostics") if lang == "en" else ("数据面", "静态预匹配", "诊断")
    for anchor in previous:
        require(f'id="{anchor}"' in html, f"{lang}: lost previous anchor {anchor}")
    for field in fields:
        require(f'id="{field.replace(".", "")}"' in html, f"{lang}: missing anchor {field}")
    for slug in dedicated + related:
        url = base + slug + "/"
        require("ebpf" in page(url).split("<h1", 1)[-1].lower(), f"{url}: missing eBPF entry")
        check_links(url, slug in dedicated)
    nav = Path(f"out/{lang}/navigation.json").read_text()
    search = json.loads(gzip.decompress(Path(f"out/{lang}/search.bin").read_bytes()))
    for slug in dedicated:
        require(base + slug in nav and any(p["url"] == base + slug for p in search),
                f"{lang}: missing navigation or search entry for {slug}")
    structure, mark_rule = examples(ref)
    require("bypass_mark" in mark_rule, f"{ref}: missing mark rule example")
    configs = examples(root / (guide + suffix + ".mdx"))
    require(len(configs) >= 4, f"{lang}: missing setup examples")
    for index, config in enumerate(configs, 1):
        require(any(i.get("type") == "ebpf" for i in config.get("inbounds", [])),
                f"{lang}: no eBPF inbound in guide example {index}")
    samples[lang] = [dict(inbounds=[structure]),
                     dict(inbounds=[dict(type="ebpf", local=mark_rule)]), *configs]
    for index, config in enumerate(samples[lang], 1):
        check_config(args.binary.resolve(), config, f"{lang} example {index}")

require(samples["en"] == samples["zh-Hans"], "Translated examples differ")
print(f"Validated {len(fields)} fields and {len(samples['en'])} examples per language")
