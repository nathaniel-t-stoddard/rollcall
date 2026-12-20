import re
from decimal import Decimal


def reconcile(contracts, sis, payments, stats):
    def index(source, rows, key, parse):
        values, blocked = {}, set()
        for n, row in enumerate(rows, 1):
            sid = str(row.get(key, "")).strip().upper()
            sid = re.sub("^S-", "S", sid)
            if not re.fullmatch("S[0-9]+", sid):
                stats["rejected"].append(f"{source} row {n} • invalid ID")
                continue
            if sid in blocked:
                continue
            try:
                value = parse(row)
                if sid in values:
                    if value != values[sid]:
                        raise ValueError("conflicting duplicates")
                    stats["duplicates"] += 1
                values[sid] = value
            except (ValueError, KeyError, TypeError, AttributeError) as err:
                stats["rejected"].append(f"{source} {sid} • {err}")
                blocked.add(sid)
                values.pop(sid, None)
        return values, blocked

    def grade(row):
        raw = str(row["grade"]).strip()
        if not raw.isdigit() or not 1 <= int(raw) <= 12:
            raise ValueError("invalid grade")
        return int(raw)

    def cents(row):
        raw = row["deposit"].strip()
        if not re.fullmatch(r"\$?(?:\d+|\d{1,3}(?:,\d{3})+)\.\d\d", raw):
            raise ValueError("invalid USD amount")
        return int(Decimal(raw.replace("$", "").replace(",", "")) * 100)

    signed, _ = index(
        "Admissions",
        contracts,
        "studentId",
        lambda r: (r["name"].strip(), grade(r), r["status"].strip().lower()),
    )
    grades, invalid = index("Registrar", sis, "studentId", grade)
    money, _ = index("Finance", payments, "reference", cents)
    result = []
    for sid, (name, target, status) in signed.items():
        if status != "signed":
            continue
        actual, paid = grades.get(sid), money.get(sid)
        issues = []
        if sid in invalid:
            issues.append("Verify registration")
        elif actual is None:
            issues.append("Missing registration")
        elif actual != target:
            issues.append("Grade mismatch")
        if paid is None:
            issues.append("Verify deposit")
        elif paid == 0:
            issues.append("Deposit pending")
        result.append(
            dict(
                studentId=sid,
                studentName=name,
                contractGrade=target,
                sisGrade=actual,
                depositCents=paid,
                issues=issues,
            )
        )
    return result
