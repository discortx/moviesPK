"""Build a standalone private HTML view from downloaded seat-coverage.json artifacts."""

import argparse
import json
from pathlib import Path


def render(directory: Path) -> str:
    reports = []
    paths = [directory] if directory.is_file() else sorted(directory.rglob("seat-coverage.json"))
    for path in paths:
        item = json.loads(path.read_text(encoding="utf-8-sig"))
        # Retain only listing evidence needed by the view. Exclude partner data.
        for cinema in item["cinemas"]:
            cinema.pop("pilotScreenings", None)
        reports.append({k: item[k] for k in ("runStartedAt", "dryRun", "cinemas") if k in item})
    if not reports:
        raise ValueError("No seat-coverage.json files found")
    payload = json.dumps(reports, separators=(",", ":"), allow_nan=False).replace("<", r"\u003c")
    template = Path(__file__).with_name("seat-coverage.html").read_text(encoding="utf-8-sig")
    return template.replace("/*REPORTS*/[]", payload, 1)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.output.suffix.lower() != ".html":
        parser.error("Use a private .html destination outside the repository")
    if args.output.resolve().is_relative_to(Path(__file__).resolve().parents[1]):
        parser.error("Keep generated reports outside the checkout")
    args.output.write_text(render(args.source), encoding="utf-8")


if __name__ == "__main__":
    main()
