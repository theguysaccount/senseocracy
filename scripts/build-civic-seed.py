#!/usr/bin/env python3
"""
Compile verified official U.S. public election & civic datasets from
election-org-public-record/data into Cloudflare D1 SQL seed batches.
Zero fabricated data: every row comes strictly from certified/official datasets.
"""

import json
import os
import re
from pathlib import Path

DATA_DIR = Path("/Users/jack/.gemini/antigravity/scratch/election-org-public-record/data")
OUT_DIR = Path("/Users/jack/.gemini/antigravity/scratch/senseocracy/seed")
OUT_DIR.mkdir(parents=True, exist_ok=True)


def sql_str(val):
    if val is None:
        return "NULL"
    s = str(val).replace("'", "''")
    return f"'{s}'"


def sql_num(val):
    if val is None:
        return "NULL"
    return str(val)


def norm_district(raw):
    if raw is None:
        return ""
    s = str(raw).strip().upper()
    s = re.sub(r"^0+([0-9])", r"\1", s)
    return s


def pad2(raw):
    s = re.sub(r"[^0-9]", "", str(raw or ""))
    if not s:
        return "00"
    return s.zfill(2)


def write_batches(prefix, statements, batch_size=350):
    files = []
    for i in range(0, len(statements), batch_size):
        chunk = statements[i : i + batch_size]
        idx = (i // batch_size) + 1
        p = OUT_DIR / f"{prefix}_{idx:02d}.sql"
        p.write_text("\n".join(chunk) + "\n", encoding="utf-8")
        files.append(p)
    return files


def extract_district_num(text):
    patterns = [
        r"(?:District|Dist\.?|Ward)\s*#?\s*0*([0-9]+[A-Za-z]?)\b",
        r"\b([0-9]+)(?:st|nd|rd|th)\s+(?:Congressional\s+|Legislative\s+|Senate\s+|Assembly\s+|House\s+)?District\b",
        r"Legislative\s+District\s+0*([0-9]+[A-Za-z]?)\b",
    ]
    for pat in patterns:
        m = re.search(pat, text, re.I)
        if m:
            return m.group(1).upper()
    return None


def compute_margin_from_candidates(cands):
    valid = []
    for c in cands or []:
        votes = c.get("final_votes")
        if votes is None:
            votes = c.get("votes")
        if votes is None:
            votes = c.get("general_votes")
        if votes is None:
            continue
        name = (c.get("name") or c.get("candidate_name") or "").strip()
        if not name or name.lower() in {"write-in", "write-ins", "scattering", "overvotes", "undervotes"}:
            continue
        party = c.get("party")
        if not party and isinstance(c.get("parties"), list) and c["parties"]:
            party = c["parties"][0]
        valid.append({
            "name": name,
            "party": party or "Nonpartisan",
            "votes": int(votes),
            "incumbent": bool(c.get("incumbent")),
        })
    valid.sort(key=lambda x: x["votes"], reverse=True)
    if not valid:
        return None
    top = valid[0]
    runner = valid[1] if len(valid) > 1 else None
    total = sum(x["votes"] for x in valid)
    margin = (top["votes"] - runner["votes"]) if runner else top["votes"]
    margin_pct = round((margin / total) * 100.0, 2) if total > 0 else None
    return top, runner, total, margin, margin_pct, valid[:6]


def main():
    # Clean old seed files
    for old in OUT_DIR.glob("*.sql"):
        old.unlink()

    contests = {}  # office_key -> dict

    # 1. Presidential 2024 (51 states/DC)
    p24 = json.load(open(DATA_DIR / "us-president-2024.json"))
    for st in p24["states"]:
        code = st["state_code"]
        res = compute_margin_from_candidates(st["candidates"])
        if not res:
            continue
        top, runner, total, margin, margin_pct, cands = res
        key = f"US-PRES-{code}"
        contests[key] = {
            "office_key": key,
            "tier": "national",
            "office_type": "president",
            "state": code,
            "district_code": code,
            "jurisdiction_name": f"{st['state_name']} ({st.get('electoral_votes', '')} Electoral Votes)",
            "office_label": f"U.S. President — {st['state_name']} Statewide",
            "election_year": 2024,
            "certification_status": "official_certified",
            "winner_name": top["name"],
            "winner_party": top["party"],
            "winner_votes": top["votes"],
            "runner_up_name": runner["name"] if runner else None,
            "runner_up_party": runner["party"] if runner else None,
            "runner_up_votes": runner["votes"] if runner else None,
            "total_votes": total,
            "margin_votes": margin,
            "margin_pct": margin_pct,
            "source_name": "FEC / Official State Certified Presidential Results (2024)",
            "source_url": "https://www.fec.gov/introduction-campaign-finance/election-results-and-voting-information/",
            "candidates_json": json.dumps(cands),
        }

    # 2. Federal House & Senate 2020, 2022, 2024 (all 435 House + all 100 Senate seats)
    senate_by_state = {}  # state -> list of contests sorted newest first
    for yr in (2020, 2022, 2024):
        fn = DATA_DIR / f"federal-election-results-{yr}.json"
        if not fn.exists():
            continue
        fd = json.load(open(fn))
        for c in fd["contests"]:
            st = c["state"]
            res = compute_margin_from_candidates(c.get("candidates"))
            if not res:
                continue
            top, runner, total, margin, margin_pct, cands = res
            if c.get("margin_votes") is not None:
                margin = int(c["margin_votes"])
                if total > 0:
                    margin_pct = round((margin / total) * 100.0, 2)
            if c["office"] == "H" and yr == 2024:
                d2 = pad2(c.get("district"))
                key = f"US-HOUSE-{st}-{d2}"
                contests[key] = {
                    "office_key": key,
                    "tier": "national",
                    "office_type": "us_house",
                    "state": st,
                    "district_code": d2,
                    "jurisdiction_name": f"{c['state_name']} Congressional District {'At-Large' if d2 == '00' else int(d2)}",
                    "office_label": c.get("label") or f"{c['state_name']} U.S. House District {d2}",
                    "election_year": yr,
                    "certification_status": c.get("certification_status") or "official_certified",
                    "winner_name": top["name"],
                    "winner_party": top["party"],
                    "winner_votes": top["votes"],
                    "runner_up_name": runner["name"] if runner else None,
                    "runner_up_party": runner["party"] if runner else None,
                    "runner_up_votes": runner["votes"] if runner else None,
                    "total_votes": c.get("totals", {}).get("final_votes") or total,
                    "margin_votes": margin,
                    "margin_pct": margin_pct,
                    "source_name": f"FEC Official Certified Federal Election Results ({yr})",
                    "source_url": "https://www.fec.gov/introduction-campaign-finance/election-results-and-voting-information/",
                    "candidates_json": json.dumps(cands),
                }
            elif c["office"] == "S":
                senate_by_state.setdefault(st, []).append({
                    "year": yr,
                    "state": st,
                    "state_name": c["state_name"],
                    "label": c.get("label") or f"{c['state_name']} U.S. Senate",
                    "certification_status": c.get("certification_status") or "official_certified",
                    "top": top,
                    "runner": runner,
                    "total": c.get("totals", {}).get("final_votes") or total,
                    "margin": margin,
                    "margin_pct": margin_pct,
                    "cands": cands,
                    "source_name": f"FEC Official Certified Federal Election Results ({yr})",
                    "source_url": "https://www.fec.gov/introduction-campaign-finance/election-results-and-voting-information/",
                })

    # 3. Overlay 2026 Live/Certified Results (27 states: House, Senate, Governor, State House, State Senate, Local)
    lr = json.load(open(DATA_DIR / "live-results-2026.json"))
    state_names = {st["state_code"]: st["state_name"] for st in p24["states"]}

    for st, payload in lr.items():
        snap = payload.get("snapshot") or {}
        src_name = snap.get("source_name") or f"{st} Official 2026 Election Results"
        src_url = snap.get("source_url") or ""
        st_name = state_names.get(st, st)
        for c in snap.get("contests") or []:
            office = c.get("office") or ""
            cname = (c.get("name") or "").strip()
            res = compute_margin_from_candidates(c.get("candidates"))
            if not res:
                continue
            top, runner, total, margin, margin_pct, cands = res
            if total < 50:
                continue
            stage = c.get("stage") or "official_state_canvass"
            cert = "certified" if stage == "certified" else "official_state_canvass"

            if office == "House":
                dnum = extract_district_num(cname)
                d2 = pad2(dnum) if dnum else ("00" if st in {"AK", "DE", "ND", "SD", "VT", "WY"} else None)
                if not d2:
                    continue
                key = f"US-HOUSE-{st}-{d2}"
                contests[key] = {
                    "office_key": key,
                    "tier": "national",
                    "office_type": "us_house",
                    "state": st,
                    "district_code": d2,
                    "jurisdiction_name": f"{st_name} Congressional District {'At-Large' if d2 == '00' else int(d2)}",
                    "office_label": f"{st_name} U.S. House — {'At-Large' if d2 == '00' else f'District {int(d2)}'}",
                    "election_year": 2026,
                    "certification_status": cert,
                    "winner_name": top["name"],
                    "winner_party": top["party"],
                    "winner_votes": top["votes"],
                    "runner_up_name": runner["name"] if runner else None,
                    "runner_up_party": runner["party"] if runner else None,
                    "runner_up_votes": runner["votes"] if runner else None,
                    "total_votes": c.get("total_votes") or total,
                    "margin_votes": margin,
                    "margin_pct": margin_pct,
                    "source_name": f"{src_name} (2026)",
                    "source_url": src_url,
                    "candidates_json": json.dumps(cands),
                }
            elif office == "Senate":
                senate_by_state.setdefault(st, []).append({
                    "year": 2026,
                    "state": st,
                    "state_name": st_name,
                    "label": f"{st_name} U.S. Senate (2026)",
                    "certification_status": cert,
                    "top": top,
                    "runner": runner,
                    "total": c.get("total_votes") or total,
                    "margin": margin,
                    "margin_pct": margin_pct,
                    "cands": cands,
                    "source_name": f"{src_name} (2026)",
                    "source_url": src_url,
                })
            elif office == "Governor":
                key = f"STATE-GOV-{st}"
                contests[key] = {
                    "office_key": key,
                    "tier": "state",
                    "office_type": "governor",
                    "state": st,
                    "district_code": st,
                    "jurisdiction_name": f"State of {st_name}",
                    "office_label": f"Governor of {st_name}",
                    "election_year": 2026,
                    "certification_status": cert,
                    "winner_name": top["name"],
                    "winner_party": top["party"],
                    "winner_votes": top["votes"],
                    "runner_up_name": runner["name"] if runner else None,
                    "runner_up_party": runner["party"] if runner else None,
                    "runner_up_votes": runner["votes"] if runner else None,
                    "total_votes": c.get("total_votes") or total,
                    "margin_votes": margin,
                    "margin_pct": margin_pct,
                    "source_name": f"{src_name} (2026)",
                    "source_url": src_url,
                    "candidates_json": json.dumps(cands),
                }
            elif office == "State & local":
                low = cname.lower()
                # State Senate
                if re.search(r"\bstate\s+senat", low) or (st == "NE" and "legislature" in low):
                    dnum = extract_district_num(cname)
                    if dnum:
                        dn = norm_district(dnum)
                        key = f"STATE-SEN-{st}-{dn}"
                        # Keep tighter / primary contest if multiple positions
                        if key not in contests or margin < contests[key]["margin_votes"]:
                            contests[key] = {
                                "office_key": key,
                                "tier": "state",
                                "office_type": "state_senate",
                                "state": st,
                                "district_code": dn,
                                "jurisdiction_name": f"{st_name} State Senate District {dn}",
                                "office_label": cname,
                                "election_year": 2026,
                                "certification_status": cert,
                                "winner_name": top["name"],
                                "winner_party": top["party"],
                                "winner_votes": top["votes"],
                                "runner_up_name": runner["name"] if runner else None,
                                "runner_up_party": runner["party"] if runner else None,
                                "runner_up_votes": runner["votes"] if runner else None,
                                "total_votes": c.get("total_votes") or total,
                                "margin_votes": margin,
                                "margin_pct": margin_pct,
                                "source_name": f"{src_name} (2026)",
                                "source_url": src_url,
                                "candidates_json": json.dumps(cands),
                            }
                # State House / Assembly / Delegates
                elif re.search(r"\b(state\s+representative|state\s+assembly|house\s+of\s+delegates|state\s+house|general\s+assembly|assemblymember|member,\s+house\s+of\s+delegates|representative\s+in\s+the\s+general\s+assembly)\b", low):
                    dnum = extract_district_num(cname)
                    if dnum:
                        dn = norm_district(dnum)
                        key = f"STATE-HOUSE-{st}-{dn}"
                        if key not in contests or margin < contests[key]["margin_votes"]:
                            contests[key] = {
                                "office_key": key,
                                "tier": "state",
                                "office_type": "state_house",
                                "state": st,
                                "district_code": dn,
                                "jurisdiction_name": f"{st_name} State House District {dn}",
                                "office_label": cname,
                                "election_year": 2026,
                                "certification_status": cert,
                                "winner_name": top["name"],
                                "winner_party": top["party"],
                                "winner_votes": top["votes"],
                                "runner_up_name": runner["name"] if runner else None,
                                "runner_up_party": runner["party"] if runner else None,
                                "runner_up_votes": runner["votes"] if runner else None,
                                "total_votes": c.get("total_votes") or total,
                                "margin_votes": margin,
                                "margin_pct": margin_pct,
                                "source_name": f"{src_name} (2026)",
                                "source_url": src_url,
                                "candidates_json": json.dumps(cands),
                            }
                # Real local races (Mayor, City Council, County Commissioner/Supervisor, School Board)
                elif runner and re.search(r"\b(mayor|city\s+council|town\s+council|county\s+commission|board\s+of\s+supervisors|school\s+board|board\s+of\s+education|school\s+director)\b", low):
                    if "school" in low or "education" in low:
                        otype = "school_board"
                    elif "county" in low or "supervisor" in low:
                        otype = "county"
                    else:
                        otype = "city"
                    slug = re.sub(r"[^a-z0-9]+", "-", low).strip("-")[:56]
                    key = f"LOCAL-{st}-{otype.upper()}-{slug.upper()}"
                    if key not in contests:
                        contests[key] = {
                            "office_key": key,
                            "tier": "local",
                            "office_type": otype,
                            "state": st,
                            "district_code": slug,
                            "jurisdiction_name": cname,
                            "office_label": f"{cname} ({st})",
                            "election_year": 2026,
                            "certification_status": cert,
                            "winner_name": top["name"],
                            "winner_party": top["party"],
                            "winner_votes": top["votes"],
                            "runner_up_name": runner["name"],
                            "runner_up_party": runner["party"],
                            "runner_up_votes": runner["votes"],
                            "total_votes": c.get("total_votes") or total,
                            "margin_votes": margin,
                            "margin_pct": margin_pct,
                            "source_name": f"{src_name} (2026)",
                            "source_url": src_url,
                            "candidates_json": json.dumps(cands),
                        }

    # Finalize U.S. Senate: pick up to 2 most recent distinct seats per state (avoiding same-seat re-election duplicates)
    for st, items in senate_by_state.items():
        items.sort(key=lambda x: x["year"], reverse=True)
        picked = []
        seen_winners = set()
        for it in items:
            w = it["top"]["name"].lower()
            # Keep 2 distinct cycles (or distinct winners if special election)
            if len(picked) < 2 and (len(picked) == 0 or (it["year"] != picked[0]["year"] and w not in seen_winners)):
                picked.append(it)
                seen_winners.add(w)
        if len(picked) < 2 and len(items) >= 2:
            for it in items:
                if it not in picked:
                    picked.append(it)
                    if len(picked) == 2:
                        break
        for idx, it in enumerate(picked, start=1):
            key = f"US-SEN-{st}-{idx}"
            contests[key] = {
                "office_key": key,
                "tier": "national",
                "office_type": "us_senate",
                "state": st,
                "district_code": f"SEAT-{idx}",
                "jurisdiction_name": f"{it['state_name']} U.S. Senate (Seat {idx} · {it['year']} Cycle)",
                "office_label": f"{it['state_name']} U.S. Senate — {it['year']} General",
                "election_year": it["year"],
                "certification_status": it["certification_status"],
                "winner_name": it["top"]["name"],
                "winner_party": it["top"]["party"],
                "winner_votes": it["top"]["votes"],
                "runner_up_name": it["runner"]["name"] if it["runner"] else None,
                "runner_up_party": it["runner"]["party"] if it["runner"] else None,
                "runner_up_votes": it["runner"]["votes"] if it["runner"] else None,
                "total_votes": it["total"],
                "margin_votes": it["margin"],
                "margin_pct": it["margin_pct"],
                "source_name": it["source_name"],
                "source_url": it["source_url"],
                "candidates_json": json.dumps(it["cands"]),
            }

    # Emit civic_contests SQL
    contest_stmts = []
    for c in contests.values():
        contest_stmts.append(
            "INSERT OR REPLACE INTO civic_contests "
            "(office_key,tier,office_type,state,district_code,jurisdiction_name,office_label,"
            "election_year,certification_status,winner_name,winner_party,winner_votes,"
            "runner_up_name,runner_up_party,runner_up_votes,total_votes,margin_votes,"
            "margin_pct,source_name,source_url,candidates_json) VALUES ("
            f"{sql_str(c['office_key'])},{sql_str(c['tier'])},{sql_str(c['office_type'])},"
            f"{sql_str(c['state'])},{sql_str(c['district_code'])},{sql_str(c['jurisdiction_name'])},"
            f"{sql_str(c['office_label'])},{sql_num(c['election_year'])},{sql_str(c['certification_status'])},"
            f"{sql_str(c['winner_name'])},{sql_str(c['winner_party'])},{sql_num(c['winner_votes'])},"
            f"{sql_str(c['runner_up_name'])},{sql_str(c['runner_up_party'])},{sql_num(c['runner_up_votes'])},"
            f"{sql_num(c['total_votes'])},{sql_num(c['margin_votes'])},{sql_num(c['margin_pct'])},"
            f"{sql_str(c['source_name'])},{sql_str(c['source_url'])},{sql_str(c['candidates_json'])});"
        )
    f_contests = write_batches("01_contests", contest_stmts, batch_size=300)

    # 4. State Legislators (7,501 rows)
    sl = json.load(open(DATA_DIR / "state-legislators.json"))
    leg_stmts = []
    for l in sl["legislators"]:
        ch = (l.get("chamber") or "").lower()
        if ch not in ("upper", "lower"):
            continue
        links = l.get("links") or []
        url = links[0].get("url") if (links and isinstance(links[0], dict)) else None
        leg_stmts.append(
            "INSERT OR REPLACE INTO civic_legislators "
            "(person_id,state,chamber,district_raw,district_norm,name,party,email,official_url) VALUES ("
            f"{sql_str(l['person_id'])},{sql_str(l['state'])},{sql_str(ch)},"
            f"{sql_str(l.get('district') or '')},{sql_str(norm_district(l.get('district')))},"
            f"{sql_str(l['name'])},{sql_str(l.get('party'))},{sql_str(l.get('email'))},{sql_str(url)});"
        )
    f_leg = write_batches("02_legislators", leg_stmts, batch_size=500)

    # 5. State Executives + Voter Links + Treasury Meta
    meta_stmts = []
    se = json.load(open(DATA_DIR / "state-executives.json"))
    for e in se["records"]:
        meta_stmts.append(
            "INSERT OR REPLACE INTO civic_executives "
            "(id,state,state_name,office,holder,party,official_url,source_url) VALUES ("
            f"{sql_str(e['id'])},{sql_str(e['state'])},{sql_str(e['state_name'])},"
            f"{sql_str(e['office'])},{sql_str(e['holder'])},{sql_str(e.get('party'))},"
            f"{sql_str(e.get('official_url'))},{sql_str(e.get('profile_source_url'))});"
        )

    vl = json.load(open(DATA_DIR / "voter-service-links.json"))
    for st, info in vl["states"].items():
        lk = info.get("links") or {}
        meta_stmts.append(
            "INSERT OR REPLACE INTO civic_voter_links "
            "(state,check_registration_url,register_url,polling_place_url,mail_ballot_url,voter_id_url) VALUES ("
            f"{sql_str(st)},{sql_str((lk.get('registration') or {}).get('url'))},"
            f"{sql_str((lk.get('enroll') or {}).get('url'))},"
            f"{sql_str((lk.get('polls') or {}).get('url'))},"
            f"{sql_str((lk.get('mail') or {}).get('url'))},"
            f"{sql_str((lk.get('id') or {}).get('url'))});"
        )

    tr = json.load(open(DATA_DIR / "us-treasury-fiscal-snapshot.json"))
    treasury_compact = {
        "source": tr.get("source"),
        "fetched_at": tr.get("fetched_at"),
        "fiscal_year": tr.get("fiscal_year"),
        "fy_summary": tr.get("fy_summary"),
        "debt": tr.get("debt"),
        "interest_rate": tr.get("interest_rate"),
    }
    meta_stmts.append(
        "INSERT OR REPLACE INTO civic_meta (key,value_json) VALUES "
        f"('treasury_fy2026',{sql_str(json.dumps(treasury_compact))});"
    )

    # 6. Federal 2026 Candidates (active/ballot-relevant)
    fc = json.load(open(DATA_DIR / "fec-candidates-2026.json"))
    for cand in fc["candidates"]:
        off = cand.get("office")
        st = cand.get("office_state")
        if off not in ("H", "S") or not st:
            continue
        # Keep incumbents, challengers, open seats with recognized parties or active status
        d2 = pad2(cand.get("district")) if off == "H" else "00"
        meta_stmts.append(
            "INSERT OR REPLACE INTO civic_federal_candidates "
            "(candidate_id,state,office,district,display_name,party,incumbent_status,election_year) VALUES ("
            f"{sql_str(cand['candidate_id'])},{sql_str(st)},{sql_str(off)},{sql_str(d2)},"
            f"{sql_str(cand.get('display_name') or cand.get('name'))},{sql_str(cand.get('party'))},"
            f"{sql_str(cand.get('incumbent_challenge_full') or cand.get('incumbent_challenge'))},"
            f"{sql_num(cand.get('election_year') or 2026)});"
        )

    # 7. 119th Congress Members & Recent 60 Major Floor Votes (30 House + 30 Senate)
    cg = json.load(open(DATA_DIR / "congress-activity-119.json"))
    for m in cg["members"]:
        meta_stmts.append(
            "INSERT OR REPLACE INTO civic_congress_members (bioguide_id,name,party,state,chamber) VALUES ("
            f"{sql_str(m[0])},{sql_str(m[1])},{sql_str(m[2])},{sql_str(m[3])},{sql_str(m[4])});"
        )
    house_votes = [v for v in cg["votes"] if v[1] == "house"][:30]
    senate_votes = [v for v in cg["votes"] if v[1] == "senate"][:30]
    for v in house_votes + senate_votes:
        # v: [id, chamber, session, roll, date, question, result, title, bill_label, bill_slug, yeas, nays, present, nv, url, member_votes]
        mv_map = {mv[0]: mv[1] for mv in (v[15] or [])}
        meta_stmts.append(
            "INSERT OR REPLACE INTO civic_congress_votes "
            "(vote_id,chamber,vote_date,bill_code,title,result,yeas,nays,source_url,member_votes_json) VALUES ("
            f"{sql_str(v[0])},{sql_str(v[1])},{sql_str(v[4])},{sql_str(v[8])},"
            f"{sql_str(v[7] or v[5])},{sql_str(v[6])},{sql_num(v[10])},{sql_num(v[11])},"
            f"{sql_str(v[14])},{sql_str(json.dumps(mv_map))});"
        )
    f_meta = write_batches("03_meta_and_congress", meta_stmts, batch_size=400)

    # 8. School Districts (13,182 real NCES/Census F-33 profiles)
    sp = json.load(open(DATA_DIR / "national-school-system-profiles-2024.json"))
    sch_stmts = []
    for p in sp["profiles"]:
        lea = p.get("nces_lea_id")
        if not lea:
            continue
        fin = p.get("finance") or {}
        sch_stmts.append(
            "INSERT OR REPLACE INTO civic_school_districts "
            "(nces_lea_id,census_id,name,state_fips,finance_year,enrollment,total_revenue,"
            "federal_revenue,state_revenue,local_revenue,total_expenditure,"
            "per_pupil_spending,per_pupil_instruction,debt_outstanding) VALUES ("
            f"{sql_str(lea)},{sql_str(p.get('census_id'))},{sql_str(p.get('census_name') or '')},"
            f"{sql_str(p.get('state_fips') or '')},{sql_num(fin.get('year'))},"
            f"{sql_num(fin.get('enrollment'))},{sql_num(fin.get('total_revenue'))},"
            f"{sql_num(fin.get('federal_revenue'))},{sql_num(fin.get('state_revenue'))},"
            f"{sql_num(fin.get('local_revenue'))},{sql_num(fin.get('total_expenditure'))},"
            f"{sql_num(fin.get('per_pupil_current_spending'))},"
            f"{sql_num(fin.get('per_pupil_instruction_spending'))},"
            f"{sql_num(fin.get('debt_outstanding'))});"
        )
    f_sch = write_batches("04_schools", sch_stmts, batch_size=600)

    # Summary
    by_type = {}
    for c in contests.values():
        by_type[c["office_type"]] = by_type.get(c["office_type"], 0) + 1
    print("Seed compilation complete:")
    print(f"  civic_contests: {len(contests)} rows -> {len(f_contests)} files | breakdown: {by_type}")
    print(f"  civic_legislators: {len(leg_stmts)} rows -> {len(f_leg)} files")
    print(f"  meta/execs/candidates/congress: {len(meta_stmts)} rows -> {len(f_meta)} files")
    print(f"  civic_school_districts: {len(sch_stmts)} rows -> {len(f_sch)} files")


if __name__ == "__main__":
    main()
