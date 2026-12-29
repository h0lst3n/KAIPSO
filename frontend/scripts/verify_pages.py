"""Fail closed before uploading the KAIPSO Pages artifact."""

import json
import re
from pathlib import Path

FRONTEND = Path(__file__).resolve().parents[1]
DIST = FRONTEND / "dist"
STATIC_FILES = {
    "index.html",
    "favicon.ico",
    "favicon.svg",
    "kaipso-social.png",
    "robots.txt",
    "sitemap.xml",
    "data/benchmarks.json",
}
ASSET = re.compile(r"assets/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.(?:js|css|woff2)")
SECRET = re.compile(
    rb"-----BEGIN [A-Z ]*PRIVATE KEY-----|"
    rb"\b(?:sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|"
    rb"github_pat_[A-Za-z0-9_]{40,}|(?:AKIA|ASIA)[A-Z0-9]{16})\b"
)


def verify_pages(directory: Path) -> None:
    if directory.is_symlink() or not directory.is_dir():
        raise ValueError("Invalid Pages output directory")
    published = set()
    for path in directory.rglob("*"):
        name = path.relative_to(directory).as_posix()
        if path.is_symlink():
            raise ValueError("Symbolic link in Pages output")
        if path.is_dir() and name in {"assets", "data"}:
            continue
        if not path.is_file() or path.stat().st_nlink != 1:
            raise ValueError(
                "Unexpected directory, link or special file in Pages output"
            )
        if name not in STATIC_FILES and not ASSET.fullmatch(name):
            raise ValueError("Unexpected file in Pages output")
        if SECRET.search(path.read_bytes()):
            raise ValueError("Potential credential in Pages output")
        published.add(name)

    if not STATIC_FILES <= published or not any(
        name.endswith(".js") for name in published
    ):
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

    print(f"Verified {len(published)} public files.")


if __name__ == "__main__":
    verify_pages(DIST)
