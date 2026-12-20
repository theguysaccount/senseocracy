#!/usr/bin/env python3
"""
Compile real 2026 FEC candidate fundraising, 43,648 outside Super PAC political ad spend records,
and 119th Congress exact floor-vote attendance statistics into Cloudflare D1 SQL batches.
Zero synthetic data — strictly official FEC and Clerk.House.gov / Senate.gov public records.
"""

import json
import re
from pathlib import Path

DATA_DIR = Path("/Users/jack/.gemini/antigravity/scratch/election-org-public-record/data")
OUT_DIR = Path("/Users/jack/.gemini/antigravity/scratch/senseocracy/seed_finance")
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


def pad2(raw):
    s = re.sub(r"[^0-9]", "", str(raw or ""))
    if not s:
        return "00"
    return s.zfill(2)


def norm_name(s):
    s = re.sub(r"[^a-z0-9\s]", " ", (s or "").lower())
    return re.sub(r"\s+", " ", s).strip()


def main():
    for old in OUT_DIR.glob("*.sql"):
        old.unlink()

    # 1. Aggregate all 43,648 real 2026 FEC outside Super PAC independent expenditure / ad spend records
    pa = json.load(open(DATA_DIR / "fec-political-ads-2026.json"))
    pac_support = {}
    pac_oppose = {}
    for r in pa.get("records", []):
        # r[0]=cand_id, r[4]=amount, r[5]='S' or 'O'
        if not isinstance(r, list) or len(r) < 6:
            continue
        cid = r[0]
        amt = float(r[4] or 0)
        so = str(r[5] or "").upper()
        if not cid or amt <= 0:
            continue
        if so == "S":
            pac_support[cid] = pac_support.get(cid, 0.0) + amt
        elif so == "O":
            pac_oppose[cid] = pac_oppose.get(cid, 0.0) + amt

    # 2. Compile real 2026 FEC candidate financial summaries
    fc = json.load(open(DATA_DIR / "fec-candidates-2026.json"))
    fin_stmts = []
    for c in fc.get("candidates", []):
        off = c.get("office")
        st = c.get("office_state")
        if off not in ("H", "S", "P") or not st:
            continue
        cid = c["candidate_id"]
        d2 = pad2(c.get("district")) if off == "H" else "00"
        disp = (c.get("display_name") or c.get("name") or "").strip()
        if not disp:
            continue
        rec = c.get("total_receipts")
        disb = c.get("total_disbursements")
        coh = c.get("cash_on_hand")
        ind = c.get("individual_contributions")
        self_c = c.get("candidate_contributions")
        sup = round(pac_support.get(cid, 0.0), 2)
        opp = round(pac_oppose.get(cid, 0.0), 2)

        # Keep candidates with real financial activity, incumbent status, or PAC spend
        if not (c.get("has_financial_activity") or sup > 0 or opp > 0 or c.get("incumbent_challenge") == "I"):
            continue

        fin_stmts.append(
            "INSERT OR REPLACE INTO civic_candidate_finance "
            "(candidate_id,state,office,district,display_name,name_norm,party,incumbent_status,"
            "total_receipts,total_disbursements,cash_on_hand,individual_contributions,"
            "candidate_contributions,pac_support_spend,pac_oppose_spend,coverage_end_date) VALUES ("
            f"{sql_str(cid)},{sql_str(st)},{sql_str(off)},{sql_str(d2)},"
            f"{sql_str(disp)},{sql_str(norm_name(disp))},{sql_str(c.get('party'))},"
            f"{sql_str(c.get('incumbent_challenge_full') or c.get('incumbent_challenge'))},"
            f"{sql_num(round(rec, 2) if rec is not None else None)},"
            f"{sql_num(round(disb, 2) if disb is not None else None)},"
            f"{sql_num(round(coh, 2) if coh is not None else None)},"
            f"{sql_num(round(ind, 2) if ind is not None else None)},"
            f"{sql_num(round(self_c, 2) if self_c is not None else None)},"
            f"{sql_num(sup)},{sql_num(opp)},{sql_str(c.get('coverage_end_date'))});"
        )

    # 3. Compile real 119th Congress floor-vote participation stats across ALL 1,682 roll calls
    cg = json.load(open(DATA_DIR / "congress-activity-119.json"))
    cast_counts = {}
    missed_counts = {}
    for v in cg.get("votes", []):
        # v[15] is list of [bioguide_id, 'Y'|'N'|'P'|'NV']
        for mv in v[15] or []:
            bid, code = mv[0], mv[1]
            if code in ("Y", "N", "P"):
                cast_counts[bid] = cast_counts.get(bid, 0) + 1
            else:
                missed_counts[bid] = missed_counts.get(bid, 0) + 1

    att_stmts = []
    for m in cg.get("members", []):
        bid, name, party, st, chamber = m[0], m[1], m[2], m[3], m[4]
        cast = cast_counts.get(bid, 0)
        missed = missed_counts.get(bid, 0)
        tot = cast + missed
        if tot == 0:
            continue
        pct = round((cast / tot) * 100.0, 1)
        att_stmts.append(
            "INSERT OR REPLACE INTO civic_member_attendance "
            "(bioguide_id,name,party,state,chamber,votes_cast,votes_missed,total_votes,attendance_pct) VALUES ("
            f"{sql_str(bid)},{sql_str(name)},{sql_str(party)},{sql_str(st)},{sql_str(chamber)},"
            f"{cast},{missed},{tot},{pct});"
        )

    # Write into ~600KB chunks for fast D1 remote execution
    all_stmts = fin_stmts + att_stmts
    batch_size = 500
    chunk_files = []
    for i in range(0, len(all_stmts), batch_size):
        idx = (i // batch_size) + 1
        p = OUT_DIR / f"fin_{idx:02d}.sql"
        p.write_text("\n".join(all_stmts[i : i + batch_size]) + "\n", encoding="utf-8")
        chunk_files.append(p)

    print(
        f"Compiled {len(fin_stmts)} FEC candidate financial+PAC rows and "
        f"{len(att_stmts)} 119th Congress attendance rows into {len(chunk_files)} SQL chunks."
    )


if __name__ == "__main__":
    main()
