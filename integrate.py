import re
from decimal import Decimal


def grade(row):
    raw = str(row["grade"]).strip()
    if not re.fullmatch("[0-9]{1,2}", raw) or not 1 <= int(raw) <= 12:
        raise ValueError("invalid grade")
    return int(raw)


def cents(row):
    raw = row["deposit"].strip()
    if len(raw) > 19 or not re.fullmatch(r"\$?(?:\d+|\d{1,3}(?:,\d{3})+)\.\d\d", raw):
        raise ValueError("invalid USD amount")
    value = int(Decimal(raw.replace("$", "").replace(",", "")) * 100)
    if value > 9007199254740991:
        raise ValueError("amount out of range")
    return value


def reconcile(contracts, sis, payments, stats):
    def index(source, rows, key, parse):
        values, blocked = {}, set()
        for n, row in enumerate(rows, 1):
            if not isinstance(row, dict):
                stats["rejected"].append(f"{source} row {n} • malformed row")
                continue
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

    def contract(r):
        name, status = r["name"].strip(), r["status"].strip().lower()
        if not name or not status:
            raise ValueError("missing name or status")
        return name, grade(r), status

    signed, _ = index(
        "Admissions",
        contracts,
        "studentId",
        contract,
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
            {
                "studentId": sid,
                "studentName": name,
                "contractGrade": target,
                "sisGrade": actual,
                "depositCents": paid,
                "issues": issues,
            }
        )
    return result
