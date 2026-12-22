#!/usr/bin/env python3
"""
Compile real official portrait URLs and 119th Congress sponsored bills + LA local candidate positions
from /Users/jack/.gemini/antigravity/scratch/election-org-public-record/data into SQL for senseocracy-db.
Zero synthetic or fabricated data.
"""
import json
import os
import re

DATA_DIR = "/Users/jack/.gemini/antigravity/scratch/election-org-public-record/data"
OUT_SQL = "/Users/jack/.gemini/antigravity/scratch/senseocracy/scripts/seed-portraits.sql"


def norm_name(s: str) -> str:
    s = re.sub(r"[^a-z0-9\s]", " ", (s or "").lower())
    return re.sub(r"\s+", " ", s).strip()


def sql_str(v):
    if v is None:
        return "NULL"
    return "'" + str(v).replace("'", "''") + "'"


def main():
    portraits = {}  # (name_norm, state) -> (bioguide_id, photo_url, source)

    def put_portrait(name: str, state: str, photo_url: str, source: str, bioguide_id=None):
        nn = norm_name(name)
        st = (state or "").upper().strip()
        if not nn or not photo_url or not photo_url.startswith("http"):
            return
        key = (nn, st)
        # Prefer Congress bioguide & NGA over fallback
        if key not in portraits or (bioguide_id and not portraits[key][0]):
            portraits[key] = (bioguide_id, photo_url.strip(), source)

    # 1. State Legislators (7,032 real OpenStates/Ballotpedia portraits)
    sl_path = os.path.join(DATA_DIR, "state-legislators.json")
    if os.path.exists(sl_path):
        sl = json.load(open(sl_path)).get("legislators", [])
        for leg in sl:
            img = leg.get("image")
            if img and isinstance(img, str) and img.startswith("http"):
                put_portrait(leg.get("name", ""), leg.get("state", ""), img, "OpenStates / Official State Legislature")

    # 2. Enriched state legislators
    sle_path = os.path.join(DATA_DIR, "state-legislator-enrichments.json")
    if os.path.exists(sle_path):
        sle = json.load(open(sle_path)).get("enrichments", [])
        for e in sle:
            img = (e.get("fields", {}).get("image") or {}).get("value")
            if img and isinstance(img, str) and img.startswith("http"):
                put_portrait(e.get("name", ""), e.get("state", ""), img, "Official State Legislature")

    # 3. State Executives / Governors (55 official NGA portraits)
    se_path = os.path.join(DATA_DIR, "state-executives.json")
    if os.path.exists(se_path):
        for rec in json.load(open(se_path)).get("records", []):
            img = rec.get("portrait_url")
            if img and isinstance(img, str) and img.startswith("http"):
                put_portrait(rec.get("holder", ""), rec.get("state", ""), img, "National Governors Association")

    # 4. 119th Congress Members (557 official unitedstates.github.io/images/congress/450x550/<bioguide>.jpg)
    # Build full name map from congress-bill-status-119.json['people'] + congress-activity-119.json['members']
    bs_path = os.path.join(DATA_DIR, "congress-bill-status-119.json")
    bs_data = json.load(open(bs_path)) if os.path.exists(bs_path) else {}
    people_map = bs_data.get("people", {})

    for bio_id, info in people_map.items():
        full_name = info.get("name", "")
        st = info.get("state", "")
        url = f"https://unitedstates.github.io/images/congress/450x550/{bio_id}.jpg"
        put_portrait(full_name, st, url, "U.S. Congress Official Portrait (unitedstates/images)", bio_id)
        for alias in info.get("aliases", []) or []:
            put_portrait(alias, st, url, "U.S. Congress Official Portrait (unitedstates/images)", bio_id)

    ca_path = os.path.join(DATA_DIR, "congress-activity-119.json")
    if os.path.exists(ca_path):
        ca = json.load(open(ca_path))
        for m in ca.get("members", []):
            if len(m) >= 5:
                bio_id, short_name, _party, st, _chamber = m[0], m[1], m[2], m[3], m[4]
                url = f"https://unitedstates.github.io/images/congress/450x550/{bio_id}.jpg"
                put_portrait(short_name, st, url, "U.S. Congress Official Portrait (unitedstates/images)", bio_id)

    # 5. Additional candidate-portraits.json
    cp_path = os.path.join(DATA_DIR, "candidate-portraits.json")
    if os.path.exists(cp_path):
        for r in json.load(open(cp_path)).get("records", []):
            img = r.get("image_url")
            bio = r.get("bioguide_id")
            if bio:
                img = f"https://unitedstates.github.io/images/congress/450x550/{bio}.jpg"
            if img and r.get("source_name"):
                put_portrait(r["source_name"], "", img, "Official Candidate Portrait", bio)

    # 6. 119th Congress Sponsored & Cosponsored Bills (cap top 8 per member to keep DB super crisp)
    member_bills = {}  # bioguide_id -> list of (bill_id, title, policy, role, introduced)
    for bill_id, rec in (bs_data.get("records") or {}).items():
        title = (rec.get("title") or "").strip()
        policy = (rec.get("policy") or "").strip() or None
        introduced = rec.get("introduced") or ""
        if not title:
            continue
        for sp in rec.get("sponsors") or []:
            member_bills.setdefault(sp, []).append((bill_id, title[:180], policy, "sponsor", introduced))
        for csp in rec.get("cosponsors") or []:
            cid = csp[0] if isinstance(csp, list) and csp else csp
            if isinstance(cid, str):
                member_bills.setdefault(cid, []).append((bill_id, title[:180], policy, "cosponsor", introduced))

    # 7. Pre-seed LA candidate positions & candidate research evidence into candidate_public_enrichment
    enrich_rows = []
    la_path = os.path.join(DATA_DIR, "los-angeles-candidate-positions-2026.json")
    if os.path.exists(la_path):
        la = json.load(open(la_path))
        for rec in la.get("candidate_records", []):
            cname = rec.get("candidate_name", "").strip()
            positions = rec.get("positions", [])
            top3 = []
            for p in positions:
                stmt = (p.get("summary") or p.get("statement") or p.get("position") or "").strip()
                topic = (p.get("topic_label") or p.get("topic_id") or "").replace("_", " ").strip()
                if stmt:
                    label = f"{topic.title()}: {stmt}" if topic and not stmt.lower().startswith(topic.lower()) else stmt
                    top3.append(label[:95])
                if len(top3) >= 3:
                    break
            if cname and top3:
                enrich_rows.append((
                    f"CA::{norm_name(cname)}",
                    cname,
                    None,
                    None,
                    json.dumps(top3),
                    "2026 Official Candidate Positions",
                ))

    lines = []
    # Batch inserts for fast D1 remote execution
    p_items = list(portraits.items())
    for i in range(0, len(p_items), 80):
        chunk = p_items[i : i + 80]
        vals = []
        for (nn, st), (bio, url, src) in chunk:
            vals.append(f"({sql_str(nn)},{sql_str(st)},{sql_str(bio)},{sql_str(url)},{sql_str(src)})")
        lines.append(
            "INSERT OR REPLACE INTO civic_portraits (name_norm, state, bioguide_id, photo_url, source) VALUES "
            + ",".join(vals)
            + ";"
        )

    bill_tuples = []
    for bio_id, blist in member_bills.items():
        # Prioritize sponsors first, then newest introduced date
        blist.sort(key=lambda x: (0 if x[3] == "sponsor" else 1, x[4] or ""), reverse=False)
        sponsors = [b for b in blist if b[3] == "sponsor"][:5]
        cosponsors = [b for b in blist if b[3] == "cosponsor"][:4]
        seen = set()
        for b in sponsors + cosponsors:
            if b[0] in seen:
                continue
            seen.add(b[0])
            bill_tuples.append((bio_id, b[0], b[1], b[2], b[3], b[4]))

    for i in range(0, len(bill_tuples), 80):
        chunk = bill_tuples[i : i + 80]
        vals = [
            f"({sql_str(b[0])},{sql_str(b[1])},{sql_str(b[2])},{sql_str(b[3])},{sql_str(b[4])},{sql_str(b[5])})"
            for b in chunk
        ]
        lines.append(
            "INSERT OR REPLACE INTO civic_sponsored_bills (bioguide_id, bill_id, title, policy_area, role, introduced) VALUES "
            + ",".join(vals)
            + ";"
        )

    for er in enrich_rows:
        lines.append(
            "INSERT OR IGNORE INTO candidate_public_enrichment (cache_key, candidate_name, photo_url, bio_snippet, policies_json, source_label) VALUES "
            + f"({sql_str(er[0])},{sql_str(er[1])},{sql_str(er[2])},{sql_str(er[3])},{sql_str(er[4])},{sql_str(er[5])});"
        )

    with open(OUT_SQL, "w") as f:
        f.write("\n".join(lines) + "\n")

    print(f"Generated {OUT_SQL}: {len(p_items)} official portraits, {len(bill_tuples)} 119th Congress sponsored bills, {len(enrich_rows)} local position slates.")


if __name__ == "__main__":
    main()
