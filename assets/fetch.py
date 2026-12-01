"""Fetch the free (CC0) Poly Haven files the night scenes are built from, into assets/cache/ (not committed).

Run: python3 -I assets/fetch.py
Every file is checked against the checksum Poly Haven publishes for it.
"""

import hashlib
import json
import pathlib
import subprocess

API = "https://api.polyhaven.com/files/"
AGENT = "asset-fetch/1.0"
CACHE = pathlib.Path(__file__).resolve().parent / "cache"
ALLOWED = "https://dl.polyhaven.org/"

HDRIS = ["warm_restaurant_night"]
TEXTURES = ["dark_wood", "wood_table_001", "red_brick_03"]
TEXTURE_MAPS = ["Diffuse", "nor_gl", "Rough"]
MODELS = ["wine_bottles_01"]


def get(url: str) -> bytes:
    # curl uses the system's trusted certificates (a python.org install may have none); no redirects are followed.
    return subprocess.run(["curl", "-sf", "-m", "300", "-A", AGENT, url], check=True, capture_output=True).stdout


def save(asset: str, relative: str, entry: dict) -> int:
    root = (CACHE / asset).resolve()
    path = (root / relative).resolve()
    if not path.is_relative_to(root) or not entry["url"].startswith(ALLOWED):
        raise SystemExit(f"refusing {entry['url']} -> {relative}")
    if path.exists() and hashlib.md5(path.read_bytes()).hexdigest() == entry["md5"]:
        return 0
    data = get(entry["url"])
    if hashlib.md5(data).hexdigest() != entry["md5"]:
        raise SystemExit(f"checksum mismatch: {entry['url']}")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    print(f"{len(data) / 1e6:7.1f} MB  {asset}/{relative}")
    return len(data)


def name_of(entry: dict) -> str:
    return entry["url"].rsplit("/", 1)[1]


def main() -> None:
    total = 0
    for asset in HDRIS:
        entry = json.loads(get(API + asset))["hdri"]["2k"]["hdr"]
        total += save(asset, name_of(entry), entry)
    for asset in TEXTURES:
        files = json.loads(get(API + asset))
        for kind in TEXTURE_MAPS:
            entry = files[kind]["2k"]["jpg"]
            total += save(asset, name_of(entry), entry)
    for asset in MODELS:
        gltf = json.loads(get(API + asset))["gltf"]["2k"]["gltf"]
        total += save(asset, name_of(gltf), gltf)
        for relative, entry in gltf["include"].items():
            total += save(asset, relative, entry)
    print(f"downloaded {total / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
