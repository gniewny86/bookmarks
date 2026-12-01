#!/usr/bin/env python3
"""Import Instagram Place metadata by image hash; --write updates local files only."""
import argparse
from datetime import datetime
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import unicodedata


class Node:
    def __init__(self, tag="", attrs=(), parent=None):
        self.tag, self.attrs, self.parent = tag, dict(attrs), parent
        self.children, self.text = [], ""

    def walk(self):
        yield self
        for child in self.children:
            yield from child.walk()

    def content(self):
        return self.text + "".join(child.content() for child in self.children)


class Parser(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.root = Node()
        self.stack = [self.root]
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs, self.stack[-1])
        self.stack[-1].children.append(node)
        if tag not in {"img", "meta", "base", "br", "hr", "input", "source", "link", "wbr"}:
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                self.stack = self.stack[:i]
                break

    def handle_data(self, data):
        self.stack[-1].text += data


def slugify(text):
    text = unicodedata.normalize("NFKD", text.lower().replace("ł", "l"))
    return re.sub(r"[^a-z0-9]+", "-", text.encode("ascii", "ignore").decode()).strip("-")


def export_locations(export):
    root = Parser((export / "your_instagram_activity/media/posts.html").read_text()).root
    main = next(node for node in root.walk() if node.tag == "main")
    hashes = {}
    summary = []
    for block in main.children:
        places = set()
        for node in block.walk():
            if node.tag == "h2" and node.content().strip() == "Place":
                for row in node.parent.walk():
                    if row.tag != "tr":
                        continue
                    cells = [child for child in row.children if child.tag == "td"]
                    if len(cells) == 2 and cells[0].content().strip() == "Name":
                        places.add(cells[1].content().strip())
        if len(places) > 1:
            raise ValueError(f"Ambiguous post locations: {places}")
        place = next(iter(places), None)
        footer = block.children[-1].content().strip()
        day = datetime.strptime(footer, "%b %d, %Y %I:%M %p").date().isoformat()
        summary.append({"date": day, "place": place})
        for node in block.walk():
            href = node.attrs.get("href", "")
            if node.tag != "a" or not href.startswith("media/") or Path(href).suffix.lower() not in {".jpg", ".jpeg", ".png"}:
                continue
            image = (export / href).resolve()
            if not image.is_relative_to(export.resolve()):
                raise ValueError(f"Invalid export image path: {href}")
            digest = hashlib.sha256(image.read_bytes()).hexdigest()
            metadata = {"date": day, "place": place}
            if digest in hashes and hashes[digest] != metadata:
                raise ValueError(f"Conflicting metadata for {href}")
            hashes[digest] = metadata
    return hashes, summary


def main():
    root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--export", type=Path, default=Path.home() / "Downloads/instagram-gniewny86-2026-12-01-sKDtx5JG")
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    hashes, summary = export_locations(args.export)
    if not args.write:
        print(json.dumps(summary, ensure_ascii=False, indent=2))
        return
    names = json.loads((root / "apps/gallery/src/lib/location-names.json").read_text())
    aliases = json.loads((root / "apps/gallery/src/lib/instagram-location-slugs.json").read_text())
    overrides = json.loads((root / "apps/gallery/src/lib/location-overrides.json").read_text()).get("instagram", {})
    index = root.parent / "gallery-hosting/index.json"
    manifest = json.loads(index.read_text())
    updated = 0
    for photo in manifest["photos"]:
        if photo["source"] != "instagram":
            continue
        metadata = hashes.get(photo["sha256"])
        if metadata is None or metadata["date"] != photo["date"]:
            raise ValueError(f'Cannot safely match {photo["id"]} to export')
        place = metadata["place"]
        override = overrides.get(photo["date"])
        if override:
            if override not in names:
                raise ValueError(f"Missing Polish name for override: {override}")
            photo.update(locationSlug=override, locationName=names[override], locationSource="manual")
            updated += 1
            continue
        if place:
            slug = aliases.get(place, slugify(place))
            if slug not in names:
                raise ValueError(f"Add Polish name for {place!r}: {slug}")
            photo.update(locationSlug=slug, locationName=names[slug], locationSource="instagram-export")
            updated += 1
        else:
            photo.update(locationSlug=None, locationName=None)
    index.write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
    print(f"Updated {updated} Instagram photos with exported locations. No deployment performed.")


if __name__ == "__main__":
    main()
