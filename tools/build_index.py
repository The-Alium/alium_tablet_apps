#!/usr/bin/env python3
"""Writes index.json of an alium_tablet app repository.

    python3 tools/build_index.py            ( from the repository root )

Every apps/<id>/app.json becomes an index entry with the list of files, their sizes and sha256:
the tablet downloads exactly these files and checks them. Run it before every commit that changes an app.
"""
import hashlib, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APPS = os.path.join(ROOT, "apps")


def entry(folder):
    with open(os.path.join(folder, "app.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    app_id = os.path.basename(folder)
    if manifest.get("id") != app_id:
        sys.exit(f"{folder}: app.json id must be '{app_id}'")
    files, total = {}, 0
    for base, dirs, names in os.walk(folder):
        dirs[:] = sorted(d for d in dirs if not d.startswith("."))
        for name in sorted(names):
            if name.startswith("."):
                continue
            path = os.path.join(base, name)
            rel = os.path.relpath(path, folder).replace(os.sep, "/")
            with open(path, "rb") as f:
                data = f.read()
            files[rel] = {"size": len(data), "sha256": hashlib.sha256(data).hexdigest()}
            total += len(data)
    entry_points = manifest.get("entry") or {}
    for key in ("html", "sv"):
        if entry_points.get(key) and entry_points[key] not in files:
            sys.exit(f"{app_id}: entry.{key} '{entry_points[key]}' is missing")
    return {
        "id": app_id,
        "name": manifest.get("name", app_id),
        "version": manifest["version"],
        "description": manifest.get("description", ""),
        "icon": manifest.get("icon"),
        "permissions": manifest.get("permissions", []),
        "server": bool(entry_points.get("sv")),
        "size": total,
        "files": files,
    }


def main():
    meta_path = os.path.join(ROOT, "repo.json")
    meta = json.load(open(meta_path, encoding="utf-8")) if os.path.exists(meta_path) else {}
    apps = [entry(os.path.join(APPS, d)) for d in sorted(os.listdir(APPS))
            if os.path.isfile(os.path.join(APPS, d, "app.json"))]
    index = {"format": 1, "name": meta.get("name", "Alium"), "apps": apps}
    with open(os.path.join(ROOT, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"index.json: {len(apps)} apps")


main()
