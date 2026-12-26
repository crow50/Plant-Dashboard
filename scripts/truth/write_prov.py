"""Writes the W3C PROV-DM record of a truth finding run (issue #106): `npm run truth:prov -- blueberry`.

Reads src/data/claims/<guide>.claims.yaml, <guide>.result.json (from `npm run truth -- <guide>`) and the guide's
review stamps, and writes src/data/claims/<guide>.prov.json with the `prov` library. Nothing here serialises PROV
by hand. Needs `pip install -r scripts/truth/requirements.txt`.

Entities: each source document, each claim, each resolved value, each review stamp.
Activities: retrieval of a source, extraction of its claims, the truth finding run.
Agents: the drafting agent and the truth finding script (software), the owner (person).
"""
import json
import re
import sys
from datetime import date, datetime, timezone
from pathlib import Path

import yaml
from prov.model import ProvDocument

NS = "https://plants.ernestbaker.me/prov/"
SCRIPT_VERSION = "0.1.0"
ALGORITHM = "CRH-style weighted median and vote, shrinkage toward priors"


def at(date):
    """A date from a YAML file as a UTC timestamp at the start of the day."""
    return datetime(date.year, date.month, date.day, tzinfo=timezone.utc)


def slug(text):
    return str(text).replace(".", "-").replace(" ", "-").replace("/", "-")


def source_id(name):
    """The id a source has in every PROV record here, companion ones included (scripts/companions/write_prov.py)."""
    return "src-" + re.sub(r"[^A-Za-z0-9]+", "-", str(name)).strip("-").lower()


def main(guide):
    root = Path(__file__).resolve().parents[2]
    result = json.loads((root / f"src/data/claims/{guide}.result.json").read_text())
    claims_file = result["input"]
    config = yaml.safe_load((root / "src/data/claims/truth.config.yaml").read_text())
    guide_file = yaml.safe_load((root / f"src/data/guides/{guide}.yaml").read_text())

    doc = ProvDocument()
    doc.add_namespace("plantdash", NS)
    doc.add_namespace("schema", "https://schema.org/")

    # Agents.
    drafter = doc.agent("plantdash:drafting-agent", {
        "prov:type": "prov:SoftwareAgent",
        "plantdash:description": "Claude Code session that read the sources and recorded the claims, acting for the owner",
    })
    script = doc.agent("plantdash:truth-finding-script", {
        "prov:type": "prov:SoftwareAgent",
        "plantdash:version": SCRIPT_VERSION,
        "plantdash:algorithm": ALGORITHM,
    })
    owner = doc.agent("plantdash:owner", {"prov:type": "prov:Person"})
    doc.actedOnBehalfOf(drafter, owner)

    # Sources, with the retrieval that read each, and the claims each extraction produced.
    by_source = {}
    for source in claims_file["sources"]:
        sid = source["id"]
        named = source_id(source["name"])
        entity = doc.entity(f"plantdash:{named}", {
            "prov:type": "schema:WebPage",
            "prov:label": source["name"],
            "schema:url": source.get("url", ""),
            "schema:publisher": source.get("publisher", ""),
            "plantdash:tier": source["tier"],
            "plantdash:region": source["region"]["state"],
        })
        accessed = date.fromisoformat(str(source["accessed"])) if source.get("accessed") else None
        when = at(accessed) if accessed else None
        retrieval = doc.activity(f"plantdash:retrieval-{named}", None, when, {"prov:type": "plantdash:Retrieval"})
        doc.used(retrieval, entity, other_attributes={"prov:type": "plantdash:read"})
        extraction = doc.activity(f"plantdash:extraction-{named}", None, when, {"prov:type": "plantdash:Extraction"})
        doc.used(extraction, entity)
        doc.wasAssociatedWith(extraction, drafter)
        by_source[sid] = {"entity": entity, "extraction": extraction}
    originals = {}
    for source in claims_file["sources"]:
        original = source.get("derivedFrom")
        if not original:
            continue
        if original.startswith("external:"):
            # The original was not read; it is still the one thing its copies restate.
            name = original[len("external:"):]
            if name not in originals:
                originals[name] = doc.entity(f"plantdash:{source_id(name)}", {"prov:label": name})
            target = originals[name]
        else:
            target = by_source[original]["entity"]
        # One source restating another: the pair counts as one vote where both speak.
        doc.wasDerivedFrom(by_source[source["id"]]["entity"], target,
                           other_attributes={"prov:type": "prov:Revision", "plantdash:declaredBy": "hand"})

    claim_entities = {}
    for claim in claims_file["claims"]:
        key = f"{claim['source']}--{slug(claim['object'])}"
        attrs = {
            "prov:type": "plantdash:Claim",
            "plantdash:field": claim["object"],
            "plantdash:value": json.dumps(claim["value"]),
        }
        for name in ("evidence", "quote", "note"):
            if claim.get(name):
                attrs[f"plantdash:{name}"] = claim[name]
        entity = doc.entity(f"plantdash:claim-{key}", attrs)
        src = by_source[claim["source"]]
        doc.wasDerivedFrom(entity, src["entity"])
        doc.wasGeneratedBy(entity, src["extraction"])
        claim_entities[(claim["source"], claim["object"])] = entity

    # The run: used every claim, generated each resolved value with its support and the source weights.
    run = doc.activity("plantdash:truth-finding-run", None, None, {
        "prov:type": "plantdash:TruthFindingRun",
        "plantdash:algorithm": ALGORITHM,
        "plantdash:rounds": result["rounds"],
        "plantdash:converged": result["converged"],
        "plantdash:settings": json.dumps(config, sort_keys=True),
    })
    doc.wasAssociatedWith(run, script)
    for entity in claim_entities.values():
        doc.used(run, entity)

    weights = {s["id"]: s for s in result["sources"]}
    for field in result["objects"]:
        if "pick" not in field:
            continue
        resolved = doc.entity(f"plantdash:resolved-{slug(field['id'])}", {
            "prov:type": "plantdash:ResolvedValue",
            "plantdash:field": field["id"],
            "plantdash:value": json.dumps(field["pick"]),
            "plantdash:support": field["support"],
            "plantdash:spread": field["spread"],
            "plantdash:flags": ",".join(field["flags"]),
            "plantdash:voterWeights": json.dumps({v["source"]: v["weight"] for v in field["voters"]}),
        })
        doc.wasGeneratedBy(resolved, run)
        doc.wasAttributedTo(resolved, script)
        for voter in field["voters"]:
            doc.wasDerivedFrom(resolved, claim_entities[(voter["source"], field["id"])], run)
        for merged in field["merged"]:
            # Counted with the source it restates, so its claim was not a separate vote.
            doc.wasDerivedFrom(resolved, claim_entities[(merged["source"], field["id"])], run,
                               other_attributes={"plantdash:note": f"counted with {merged['into']}"})
    for sid, s in weights.items():
        doc.entity(f"plantdash:source-weight-{sid}", {
            "prov:type": "plantdash:SourceWeight",
            "plantdash:prior": s["prior"],
            "plantdash:reliability": s["reliability"],
            "plantdash:weight": s["weight"],
        })
        doc.wasGeneratedBy(f"plantdash:source-weight-{sid}", run)

    # Review stamps: each is the owner's review activity's product, attributed to the owner.
    # PyYAML reads the key `on` as the boolean True (YAML 1.1), so a stamp's date is under either.
    for section, stamp in (guide_file.get("reviews") or {}).items():
        if not stamp:
            continue
        stamp_entity = doc.entity(f"plantdash:stamp-{section}", {
            "prov:type": "plantdash:ReviewStamp",
            "plantdash:section": section,
            "plantdash:by": stamp["by"],
            "plantdash:revision": stamp["revision"],
        })
        review = doc.activity(f"plantdash:review-{section}", None, at(stamp.get("on", stamp.get(True))), {"prov:type": "plantdash:Review"})
        doc.wasGeneratedBy(stamp_entity, review)
        doc.wasAssociatedWith(review, owner)
        doc.wasAttributedTo(stamp_entity, owner)

    out = root / f"src/data/claims/{guide}.prov.json"
    out.write_text(doc.serialize(indent=2, sort_keys=True) + "\n")
    print(f"{guide}: wrote {out.relative_to(root)}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: npm run truth:prov -- <guide slug>")
    main(sys.argv[1])
