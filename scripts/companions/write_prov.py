"""Writes W3C PROV-DM records (PROV-JSON) for the companion data of every built-in guide (issue #82, pass 2).

Reads src/data/guides/<slug>.yaml and writes src/data/companions/<slug>.prov.json, for each guide that lists
companions, badNeighbours or otherNeighbours. Entities: each source (with its tier and any derivedFrom original)
and each neighbour claim. Each claim is wasDerivedFrom the sources it names; a copy (a source with derivedFrom)
is wasDerivedFrom its original. Run: ~/.venvs/prov/bin/python -I scripts/companions/write_prov.py
"""
import json
import re
import sys
from pathlib import Path

import yaml
from prov.model import ProvDocument

NS = "https://plants.ernestbaker.me/prov/"
ROOT = Path(__file__).resolve().parents[2]


def slug(text):
    return re.sub(r"[^A-Za-z0-9]+", "-", str(text)).strip("-").lower()


def build(guide_id, data):
    doc = ProvDocument()
    doc.set_default_namespace(NS)
    doc.add_namespace("plantdash", NS)
    sources = {}
    for s in data.get("sources") or []:
        sid = f"src-{slug(s['name'])}"
        sources[s["name"]] = sid
        ent = doc.entity(f"plantdash:{sid}", {"prov:label": s["name"], "plantdash:tier": s.get("tier", "unset")})
    # a copy's original is an entity too, even when the guide does not list it as a source
    for s in data.get("sources") or []:
        if s.get("derivedFrom"):
            orig = s["derivedFrom"]
            if orig not in sources:
                sources[orig] = f"src-{slug(orig)}"
                doc.entity(f"plantdash:{sources[orig]}", {"prov:label": orig, "plantdash:tier": "unset"})
            doc.wasDerivedFrom(f"plantdash:{sources[s['name']]}", f"plantdash:{sources[orig]}")
    run = doc.activity(f"plantdash:extract-{guide_id}", None, None, {"prov:label": "companion data extracted from sources"})
    agent = doc.agent("plantdash:drafting-agent", {"prov:label": "Claude (drafting agent)"})
    doc.wasAssociatedWith(run, agent)
    claims = []
    for list_key, role in (("companions", "good"), ("badNeighbours", "bad"), ("otherNeighbours", None)):
        for n in data.get(list_key) or []:
            name = n.get("guideId") or n.get("name")
            r = role or n.get("role")
            claims.append((f"claim-{slug(r)}-{slug(name)}", name, r, n))
    for cid, name, r, n in claims:
        ent = doc.entity(f"plantdash:{cid}", {"prov:label": f"{r} neighbour: {name}", "plantdash:evidence": n.get("evidence", ""), "plantdash:weight": n.get("weight", "")})
        doc.wasGeneratedBy(ent, run)
        for src_name in n.get("sources") or []:
            if src_name in sources:
                doc.wasDerivedFrom(ent, f"plantdash:{sources[src_name]}")
    return doc


def main():
    out_dir = ROOT / "src" / "data" / "companions"
    out_dir.mkdir(parents=True, exist_ok=True)
    written = 0
    for path in sorted((ROOT / "src" / "data" / "guides").glob("*.yaml")):
        data = yaml.safe_load(path.read_text())
        if not any(data.get(k) for k in ("companions", "badNeighbours", "otherNeighbours")):
            continue
        doc = build(path.stem, data)
        (out_dir / f"{path.stem}.prov.json").write_text(doc.serialize(indent=2) + "\n")
        written += 1
    print(f"wrote {written} PROV records")


if __name__ == "__main__":
    sys.exit(main())
