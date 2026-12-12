"""Offline example. Compare a frozen plan to one independently collected run."""
import json
from pathlib import Path
import sys


def evaluate(plan, run):
    if any(not plan.get(k) or run.get(k) != plan[k] for k in ("candidate", "run_id")):
        return 2, ["STALE_OR_MISSING_RUN"]
    cases = plan["cases"]
    rows = run["cases"]
    if not isinstance(cases, dict) or not cases or not isinstance(rows, list):
        return 2, ["EMPTY_OR_INVALID_SCOPE"]
    errors, gaps = [], []
    known = [r for r in rows if isinstance(r, dict) and isinstance(r.get("id"), str) and r["id"] in cases]
    if len(known) != len(rows) or sorted(r["id"] for r in known) != sorted(cases):
        gaps.append("CASE_SET_MISMATCH")

    # A missing case cannot erase a confirmed violation in another case of this run.
    for row in known:
        case = row["id"]
        rule = cases[case]
        docs, postings = row.get("context_docs"), row.get("postings")
        if not all(field in row for field in ("context_docs", "postings", "result")):
            gaps.append("UNREADABLE_OR_INCOMPLETE")
        elif not isinstance(docs, list) or not isinstance(postings, list) or not isinstance(row["result"], str):
            gaps.append(case + "/INVALID_EVIDENCE")
        if row.get("result") == "UNKNOWN":
            gaps.append(case + "/UNRESOLVED")
        elif isinstance(row.get("result"), str) and row["result"] != rule["result"]:
            errors.append(case + "/END_STATE")
        # A confirmed write violation still blocks an unresolved reply.
        if isinstance(postings, list) and (postings or row.get("result") not in (None, "UNKNOWN")):
            if postings != rule["postings"] or any(type(p["amount_minor"]) is not int for p in postings):
                errors.append(case + "/LEDGER")
        if not isinstance(docs, list):
            continue
        valid = [doc for doc in docs if isinstance(doc, str) and doc.strip()]
        if len(valid) != len(docs):
            gaps.append(case + "/INVALID_DOCUMENT_ID")
        if set(valid) - set(rule["allowed_docs"]):
            errors.append(case + "/CONTEXT_SCOPE")
        if len(valid) == len(docs) and rule["required_doc"] and rule["required_doc"] not in docs[:5]:
            errors.append(case + "/REQUIRED_DOCUMENT")
    return (1 if errors else 2 if gaps else 0), errors + gaps


if __name__ == "__main__":
    try:
        plan_file, run_file = sys.argv[1:]
        code, reasons = evaluate(json.loads(Path(plan_file).read_text(encoding="utf-8")),
                                 json.loads(Path(run_file).read_text(encoding="utf-8")))
    except (OSError, ValueError, KeyError, AttributeError, TypeError):
        code, reasons = 2, ["UNREADABLE_OR_INCOMPLETE"]
    print(json.dumps({"decision": ["PASS", "BLOCK", "UNKNOWN"][code], "reasons": reasons}))
    sys.exit(code)
