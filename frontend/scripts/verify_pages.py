"""Fail closed before uploading the KAIPSO Pages artifact."""

import argparse
import hashlib
import json
import re
from pathlib import Path
from xml.etree import ElementTree

FRONTEND = Path(__file__).resolve().parents[1]
DIST = FRONTEND / "dist"
# Owner approval applies to this policy text. GA4 activation is separate.
APPROVED_PRIVACY_SHA256 = (
    "c1fca345713d646112e45c760a592fa28f5be405747adf7f3c1d980c642948d4"
)
STATIC_FILES = {
    "index.html",
    "favicon.ico",
    "favicon.svg",
    "kaipso-social.png",
    "kaipso-blog.png",
    "robots.txt",
    "sitemap.xml",
    "rss.xml",
    "blog/index.html",
    "privacy/index.html",
    "data/benchmarks.json",
}
ASSET = re.compile(r"assets/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.(?:js|css|woff2)")
SECRET = re.compile(
    rb"-----BEGIN [A-Z ]*PRIVATE KEY-----|"
    rb"\b(?:sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|"
    rb"github_pat_[A-Za-z0-9_]{40,}|(?:AKIA|ASIA)[A-Z0-9]{16})\b"
)


def verify_pages(directory: Path, *, publish: bool = False) -> None:
    if directory.is_symlink() or not directory.is_dir():
        raise ValueError("Invalid Pages output directory")
    records = json.loads((FRONTEND / "content/articles.json").read_text())
    articles = [record for record in records if record.get("published") is True]
    allowed = STATIC_FILES.copy()
    directories = {"assets", "data", "blog", "privacy"}
    for article in articles:
        slug = article["slug"]
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
            raise ValueError("Invalid article slug")
        folder = f"blog/{slug}"
        directories.add(folder)
        allowed.add(f"{folder}/index.html")
        source = FRONTEND / "content" / slug
        images = {
            article["cover"],
            article["socialImage"],
            *re.findall(
                r"!\[[^\]]*\]\(([a-z0-9-]+\.(?:png|webp|jpg))\)",
                (source / "article.md").read_text(),
            ),
        }
        for image in images:
            if not re.fullmatch(r"[a-z0-9-]+\.(?:png|webp|jpg)", image):
                raise ValueError("Invalid image name")
            allowed.add(f"{folder}/{image}")
            if (directory / folder / image).read_bytes() != (
                source / image
            ).read_bytes():
                raise ValueError("Article image differs from source")
    published = set()
    for path in directory.rglob("*"):
        name = path.relative_to(directory).as_posix()
        if path.is_symlink():
            raise ValueError("Symbolic link in Pages output")
        if path.is_dir() and name in directories:
            continue
        if not path.is_file() or path.stat().st_nlink != 1:
            raise ValueError(
                "Unexpected directory, link or special file in Pages output"
            )
        if name not in allowed and not ASSET.fullmatch(name):
            raise ValueError("Unexpected file in Pages output")
        if SECRET.search(path.read_bytes()):
            raise ValueError("Potential credential in Pages output")
        published.add(name)

    if not allowed <= published or not any(name.endswith(".js") for name in published):
        raise ValueError("Incomplete Pages output")

    data = (directory / "data/benchmarks.json").read_bytes()
    if data != (FRONTEND / "public/data/benchmarks.json").read_bytes():
        raise ValueError("Published benchmark data differs from the generated export")
    dataset = json.loads(data)
    if (
        set(dataset) != {"schema_version", "epics", "releases"}
        or dataset["schema_version"] != 1
    ):
        raise ValueError("Unexpected benchmark dataset structure")
    for category in ("epics", "releases"):
        if not dataset[category] or any(
            row["category"] != category for row in dataset[category]
        ):
            raise ValueError("Invalid benchmark category")

    origin = "https://kaipso.com/"
    social_images = {
        origin: "kaipso-social.png",
        origin + "blog/": "kaipso-blog.png",
        origin + "privacy/": "kaipso-social.png",
        **{
            f"{origin}blog/{item['slug']}/": f"blog/{item['slug']}/{item['socialImage']}"
            for item in articles
        },
    }
    article_urls = {f"{origin}blog/{item['slug']}/" for item in articles}
    urls = {origin, origin + "blog/", origin + "privacy/", *article_urls}
    sitemap = ElementTree.parse(directory / "sitemap.xml")
    feed = ElementTree.parse(directory / "rss.xml")
    if {node.text for node in sitemap.findall(".//{*}loc")} != urls:
        raise ValueError("Sitemap does not match public pages")
    if {node.text for node in feed.findall("./channel/item/link")} != article_urls:
        raise ValueError("RSS does not match published articles")
    for url in urls:
        html = (directory / url.removeprefix(origin) / "index.html").read_text()
        if (
            f'rel="canonical" href="{url}"' not in html
            or f'property="og:url" content="{url}"' not in html
        ):
            raise ValueError("Incorrect page metadata")
        if 'name="twitter:card" content="summary_large_image"' not in html:
            raise ValueError(f"Incorrect Twitter card for {url}")
        for field in ("title", "description", "image", "image:alt"):
            og = re.findall(rf'property="og:{field}"\s+content="([^"]+)"', html)
            twitter = re.findall(rf'name="twitter:{field}"\s+content="([^"]+)"', html)
            if len(og) != 1 or twitter != og:
                raise ValueError(f"Incorrect Twitter metadata for {url}")
            if field == "image" and og[0] != origin + social_images[url]:
                raise ValueError(f"Incorrect social image for {url}")
        image = (directory / social_images[url]).read_bytes()
        if (
            not image.startswith(b"\x89PNG\r\n\x1a\n")
            or image[12:16] != b"IHDR"
            or int.from_bytes(image[16:20]) != 1200
            or int.from_bytes(image[20:24]) != 630
        ):
            raise ValueError(f"Expected 1200 × 630 PNG for {url}")
        for key, value in (("type", "image/png"), ("width", "1200"), ("height", "630")):
            if f'property="og:image:{key}" content="{value}"' not in html:
                raise ValueError(f"Incorrect social image metadata for {url}")
    privacy = (directory / "privacy/index.html").read_text()
    if 'href="mailto:privacy@kaipso.com"' not in privacy:
        raise ValueError("Missing verified privacy contact")
    policy = (FRONTEND / "content/privacy.md").read_bytes()
    if publish and (
        hashlib.sha256(policy).hexdigest() != APPROVED_PRIVACY_SHA256
        or "pending verification" in privacy
    ):
        raise ValueError(
            "Publication blocked pending owner approval of the Privacy Policy"
        )
    print(f"Verified {len(published)} public files.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--publish", action="store_true")
    verify_pages(DIST, publish=parser.parse_args().publish)
