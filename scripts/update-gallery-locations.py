#!/usr/bin/env python3
"""Add display names to the local asset index without renaming image files."""
import json
from pathlib import Path

root = Path(__file__).resolve().parent.parent
names = json.loads((root / "apps/gallery/src/lib/location-names.json").read_text())
overrides = json.loads((root / "apps/gallery/src/lib/location-overrides.json").read_text())
index_path = root.parent / "gallery-hosting/index.json"
manifest = json.loads(index_path.read_text())
unknown = {p["locationSlug"] for p in manifest["photos"] if p.get("locationSlug") and p["locationSlug"] not in names}
if unknown:
    raise SystemExit(f"Add Polish names for these slugs first: {sorted(unknown)}")
for photo in manifest["photos"]:
    override = overrides.get(photo["source"], {}).get(photo["date"])
    if override:
        if override not in names:
            raise SystemExit(f"Missing Polish name for override: {override}")
        photo.update(locationSlug=override, locationSource="manual")
    photo["locationName"] = names.get(photo.get("locationSlug"))
index_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
print(f'Updated locationName in {len(manifest["photos"])} records. No deployment performed.')
