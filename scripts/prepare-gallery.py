#!/usr/bin/env python3
"""Prepare public gallery assets from local backups (Python 3 + macOS Swift)."""
import argparse
from collections import Counter
from datetime import date, datetime, timezone
import hashlib
import html
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from import_instagram_locations import export_locations, slugify

ROOT = Path(__file__).resolve().parent.parent
LOCATION_NAMES = json.loads(
    (ROOT / "apps/gallery/src/lib/location-names.json").read_text()
)
LOCATION_OVERRIDES = json.loads(
    (ROOT / "apps/gallery/src/lib/location-overrides.json").read_text()
)
PATTERN = re.compile(
    r"^(ig|fb)_backup_(\d{4}-\d{2}-\d{2})_(\d+)(?:_(.+))?\.(jpg|jpeg|avif|png)$"
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--downloads", type=Path, default=Path.home() / "Downloads")
    parser.add_argument("--output", type=Path, default=ROOT.parent / "gallery-hosting")
    parser.add_argument("--instagram-export", type=Path, help="Original Instagram export folder, including posts.html")
    args = parser.parse_args()
    output = args.output.resolve()
    if output.exists():
        raise SystemExit(f"Output already exists; choose a fresh --output directory: {output}")

    instagram_metadata = export_locations(args.instagram_export)[0] if args.instagram_export else {}
    instagram_aliases = json.loads(
        (ROOT / "apps/gallery/src/lib/instagram-location-slugs.json").read_text()
    )
    records = []
    for platform, source in (("instagram", "ig"), ("facebook", "fb")):
        folder = args.downloads / f"{source}_backup"
        if not folder.is_dir():
            raise SystemExit(f"Missing source folder: {folder}")
        for path in sorted(folder.iterdir()):
            if not path.is_file() or path.name.startswith("."):
                continue
            match = PATTERN.fullmatch(path.name)
            if not match or match[1] != source:
                raise SystemExit(f"Unexpected filename: {path}")
            date.fromisoformat(match[2])
            records.append({
                "id": f"{source}-{match[2]}-{int(match[3]):02d}",
                "source": platform,
                "date": match[2],
                "dateKind": "post" if source == "ig" else "export-event",
                "sequence": int(match[3]),
                "locationSlug": match[4],
                "locationName": (
                    LOCATION_NAMES.get(match[4], match[4].replace("-", " ").title())
                    if match[4] else None
                ),
                "filename": path.name,
                "image": f"images/{source}/{path.name}",
                "thumbnail": f"thumbnails/{source}/{path.stem}.jpg",
                "bytes": path.stat().st_size,
                "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                "_input": str(path),
            })
            if source == "ig" and args.instagram_export:
                record = records[-1]
                metadata = instagram_metadata.get(record["sha256"])
                if metadata is None or metadata["date"] != record["date"]:
                    raise SystemExit(f"Cannot safely match Instagram export: {path}")
                place = metadata["place"]
                if place:
                    slug = instagram_aliases.get(place, slugify(place))
                    if slug not in LOCATION_NAMES:
                        raise SystemExit(f"Add Polish name for {place!r}: {slug}")
                    record.update(
                        locationSlug=slug, locationName=LOCATION_NAMES[slug],
                        locationSource="instagram-export",
                    )
    for record in records:
        override = LOCATION_OVERRIDES.get(record["source"], {}).get(record["date"])
        if override:
            record.update(
                locationSlug=override, locationName=LOCATION_NAMES[override],
                locationSource="manual",
            )
    if len({r["id"] for r in records}) != len(records):
        raise SystemExit("Duplicate image IDs")
    if not records:
        raise SystemExit("No photos found")

    # Build in a staging directory; never replace existing output or source files.
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".gallery-build-", dir=output.parent) as temp:
        stage = Path(temp)
        jobs = []
        for record in records:
            original = Path(record["_input"])
            image = stage / record["image"]
            thumb = stage / record["thumbnail"]
            image.parent.mkdir(parents=True, exist_ok=True)
            thumb.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(original, image)
            if hashlib.sha256(image.read_bytes()).hexdigest() != record["sha256"]:
                raise RuntimeError(f"Copy verification failed: {image}")
            jobs.append({"input": str(original), "output": str(thumb)})
        jobs_file = stage / "jobs.json"
        jobs_file.write_text(json.dumps(jobs))
        process = subprocess.run(
            ["swift", str(ROOT / "scripts/gallery-thumbnails.swift"), str(jobs_file)],
            text=True, capture_output=True, check=True,
        )
        dimensions = {r["input"]: r for r in json.loads(process.stdout)}
        for record in records:
            size = dimensions[record.pop("_input")]
            record.update(width=size["width"], height=size["height"])
            record["thumbnailBytes"] = (stage / record["thumbnail"]).stat().st_size
        jobs_file.unlink()
        records.sort(key=lambda r: (r["date"], r["source"], r["sequence"]))
        manifest = {
            "version": 1,
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "notes": [
                "Dates come from export records, not photo capture dates.",
                "Facebook dates refer to archived-story or profile-update events.",
                "Filename dates retain the export calendar day; no timezone conversion.",
                "Location slugs may be read from stickers or inferred from the same day.",
            ],
            "photos": records,
        }
        (stage / "index.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
        title = html.escape(f"Galeria — {len(records)} zdjęć")
        (stage / "index.html").write_text(
            '<!doctype html><html lang="pl"><meta charset="utf-8">'
            f'<title>{title}</title><h1>{title}</h1>'
            '<p>Pliki przygotowane dla przyszłej galerii.</p>'
            '<p><a href="index.json">Indeks zdjęć</a></p></html>'
        )
        stage.rename(output)
    print(json.dumps({
        "output": str(output), "photos": len(records),
        "sources": dict(Counter(r["source"] for r in records)),
        "originalBytes": sum(r["bytes"] for r in records),
        "thumbnailBytes": sum(r["thumbnailBytes"] for r in records),
    }, indent=2))


if __name__ == "__main__":
    main()
