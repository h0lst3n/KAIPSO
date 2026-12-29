import argparse
import json
import subprocess
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[1]
BASELINES_DIR = BASE_DIR / "evaluations" / "baselines"
OUTPUT_FILE = BASE_DIR / "frontend" / "public" / "data" / "benchmarks.json"


def normalize_count(value: object, legacy_key: str) -> int | None:
    if isinstance(value, dict):
        value = value.get(legacy_key)

    if value is None:
        return None

    if type(value) is int:
        return value

    raise ValueError(f"Invalid count for {legacy_key}")


def export_baseline(path: Path) -> dict:
    metadata = json.loads(path.read_text(encoding="utf-8"))
    metrics = metadata.get("supplementary_metrics", {})
    tokens = metadata.get("token_usage") or {}

    return {
        "id": path.parent.name,
        "category": path.parent.parent.name,
        "date": metadata.get("evaluation_date"),
        "application_version": metadata.get("application_version"),
        "model": metadata.get("model"),
        "number_of_cases": metadata.get("number_of_cases"),
        "total_score": metadata.get("total_score"),
        "maximum_score": metadata.get("maximum_score"),
        "score_percent": metadata.get("overall_score_percent"),
        "mean_latency_seconds": metrics.get("mean_http_latency_seconds"),
        "input_tokens": tokens.get("input_tokens"),
        "output_tokens": tokens.get("output_tokens"),
        "reasoning_tokens": tokens.get("reasoning_tokens"),
        "http_success": normalize_count(metrics.get("http_success"), "successful"),
        "schema_compliant": metrics.get("schema_compliant"),
        "reference_integrity": normalize_count(
            metrics.get("reference_integrity"), "valid"
        ),
        "original_sources_preserved": normalize_count(
            metrics.get("original_sources_preserved"), "cases"
        ),
    }


def baseline_paths(category: str, *, tracked_only: bool) -> list[Path]:
    directory = BASELINES_DIR / category
    if not tracked_only:
        return sorted(directory.glob("*/metadata.json"))

    pattern = f":(glob)evaluations/baselines/{category}/*/metadata.json"
    tracked = subprocess.check_output(
        ["git", "ls-files", "-z", "--", pattern], cwd=BASE_DIR
    )
    paths = sorted(
        BASE_DIR / name.decode("utf-8") for name in tracked.split(b"\0") if name
    )
    if not paths:
        raise ValueError(f"No tracked {category} baseline metadata found")
    subprocess.run(
        ["git", "diff", "--quiet", "HEAD", "--", pattern], cwd=BASE_DIR, check=True
    )
    if any(path.is_symlink() or path.parent.is_symlink() for path in paths):
        raise ValueError("Baseline metadata must be regular files")
    return paths


def export_dashboard(*, tracked_only: bool = False) -> None:
    data = {
        "schema_version": 1,
        "epics": [
            export_baseline(path)
            for path in baseline_paths("epics", tracked_only=tracked_only)
        ],
        "releases": [
            export_baseline(path)
            for path in baseline_paths("releases", tracked_only=tracked_only)
        ],
    }

    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)

    OUTPUT_FILE.write_text(
        json.dumps(data, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    print(f"Dashboard data exported: {OUTPUT_FILE}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Export KAIPSO benchmark summaries")
    parser.add_argument(
        "--tracked-only",
        action="store_true",
        help="Require unchanged, Git-tracked metadata",
    )
    export_dashboard(tracked_only=parser.parse_args().tracked_only)
