#!/usr/bin/env python3
"""
Generates tests/fixtures/reference.json: expected results computed by an implementation that is
independent of the JavaScript code (Python, exact Fraction/Decimal arithmetic, different algorithms).
The JavaScript tests compare the site's calculation code with these values.

Run:  python3 tools/generate-reference-fixtures.py
"""
import json, random
from decimal import Decimal, getcontext
from fractions import Fraction
from math import floor

getcontext().prec = 80
rng = random.Random(20261130)
OUT = {}

# ---------------------------------------------------------------- expressions
# Build random expression TREES and evaluate the tree directly (the text is only the printed form),
# so the JS parser/precedence is checked against a separate evaluation.
PREC = {"+": 1, "-": 1, "*": 2, "/": 2}

def num_leaf():
    kind = rng.random()
    if kind < 0.6:
        v = Fraction(rng.randint(0, 99))
        return ("num", v, str(int(v)))
    whole = rng.randint(0, 99)
    frac = rng.randint(1, 99)
    s = f"{whole}.{frac:02d}".rstrip("0")
    return ("num", Fraction(s), s)

def gen(depth):
    if depth == 0 or rng.random() < 0.25:
        return num_leaf()
    kind = rng.random()
    if kind < 0.70:
        op = rng.choice("+-*/")
        return ("bin", op, gen(depth - 1), gen(depth - 1))
    if kind < 0.85:
        return ("pow", gen(depth - 1), rng.choice([0, 1, 2, 3, -1, -2]))
    return ("neg", gen(depth - 1))

def value(node):
    t = node[0]
    if t == "num":
        return node[1]
    if t == "neg":
        return -value(node[1])
    if t == "pow":
        base = value(node[1])
        return base ** node[2]          # ZeroDivisionError for 0 ** negative
    op, a, b = node[1], value(node[2]), value(node[3])
    if op == "+": return a + b
    if op == "-": return a - b
    if op == "*": return a * b
    return a / b                         # ZeroDivisionError

def text(node, parent_prec=0, side=None):
    t = node[0]
    if t == "num":
        return node[2]
    if t == "neg":
        inner = node[1]
        body = "-" + text(inner, 3, "unary")
        return f"({body})" if parent_prec > 3 else body
    if t == "pow":
        base = text(node[1], 4, "powbase")
        exp = node[2]
        exp_text = f"({exp})" if exp < 0 and rng.random() < 0.5 else str(exp)
        s = f"{base}^{exp_text}"
        # ^ is right associative, so a power used as the BASE of another power needs parentheses
        return f"({s})" if parent_prec > 4 or (parent_prec == 4 and side == "powbase") else s
    op, a, b = node[1], node[2], node[3]
    p = PREC[op]
    left = text(a, p, "left")
    right = text(b, p + 1, "right")      # left associative: right operand needs parentheses at same precedence
    s = f"{left} {op} {right}"
    return f"({s})" if parent_prec > p else s

exprs = []
seen = set()
while len(exprs) < 400:
    tree = gen(rng.choice([1, 2, 3, 3, 4]))
    try:
        v = value(tree)
    except ZeroDivisionError:
        continue
    if abs(v) > Fraction(10**12) or (v != 0 and abs(v) < Fraction(1, 10**9)):
        continue
    s = text(tree)
    if s in seen or len(s) > 150:
        continue
    seen.add(s)
    exprs.append({"expr": s, "value": float(v), "exact": f"{v.numerator}/{v.denominator}"})
OUT["expr"] = exprs

# ---------------------------------------------------------------- unit conversion
LINEAR = {
    "length": {"mm": "0.001", "cm": "0.01", "m": "1", "km": "1000", "in": "0.0254", "ft": "0.3048", "yd": "0.9144", "mi": "1609.344"},
    "weight": {"mg": "0.001", "g": "1", "kg": "1000", "t": "1000000", "oz": "28.349523125", "lb": "453.59237"},
    "volume": {"ml": "0.001", "L": "1", "floz": "0.0295735295625", "cup": "0.2365882365", "gal": "3.785411784"},
    "area": {"sqm": "1", "sqkm": "1000000", "ha": "10000", "pyeong": "400/121", "sqft": "0.09290304", "acre": "4046.8564224"},
    "speed": {"ms": "1", "kmh": "1000/3600", "mph": "0.44704", "knot": "1852/3600"},
}
units = []
for group, table in LINEAR.items():
    keys = list(table)
    for _ in range(25):
        a, b = rng.choice(keys), rng.choice(keys)
        v = Fraction(rng.randint(1, 100000), rng.choice([1, 10, 100, 1000]))
        result = v * Fraction(table[a]) / Fraction(table[b])
        units.append({"group": group, "from": a, "to": b, "value": float(v), "expected": float(result)})
for _ in range(60):
    a, b = rng.choice("CFK"), rng.choice("CFK")
    v = Fraction(rng.randint(-2000, 5000), rng.choice([1, 10, 100]))
    def to_c(x, u):
        return x if u == "C" else (x - 32) * Fraction(5, 9) if u == "F" else x - Fraction("273.15")
    def from_c(c, u):
        return c if u == "C" else c * Fraction(9, 5) + 32 if u == "F" else c + Fraction("273.15")
    c = to_c(v, a)
    if c < Fraction("-273.15"):
        continue
    units.append({"group": "temperature", "from": a, "to": b, "value": float(v), "expected": float(from_c(c, b))})
OUT["units"] = units

# ---------------------------------------------------------------- interest (exact, loop based)
def floor_frac(x):
    return floor(x)

def deposit(p, rate_h, months, how, tax_permille):
    s = Fraction(rate_h, 10000)               # annual rate as a fraction
    if how == "simple":
        interest = floor_frac(Fraction(p) * s * months / 12)
    else:
        balance = Fraction(p)
        for _ in range(months):
            balance *= 1 + s / 12
        interest = floor_frac(balance - p)
    tax = floor_frac(Fraction(interest) * tax_permille / 1000)
    return interest, tax

def savings(m, rate_h, months, how, tax_permille):
    s = Fraction(rate_h, 10000)
    if how == "simple":
        total = Fraction(0)
        for k in range(1, months + 1):        # payment k earns interest for (months - k + 1) months
            total += Fraction(m) * s / 12 * (months - k + 1)
        interest = floor_frac(total)
    else:
        balance = Fraction(0)
        for _ in range(months):
            balance = (balance + m) * (1 + s / 12)
        interest = floor_frac(balance - m * months)
    tax = floor_frac(Fraction(interest) * tax_permille / 1000)
    return interest, tax

interest_cases = []
for _ in range(120):
    how = rng.choice(["simple", "monthly-compound"])
    kind = rng.choice(["deposit", "savings"])
    rate_h = rng.choice([0, 100, 250, 325, 400, 450, 1000, 2599, 5000, 10000, rng.randint(0, 10000)])
    months = rng.choice([1, 3, 6, 12, 12, 24, 36, 60, rng.randint(1, 600)])
    tax_permille = rng.choice([0, 154, 154, 95, rng.randint(0, 500)])
    if kind == "deposit":
        p = rng.choice([1, 10000, 1000000, 10000000, 30000000, rng.randint(1, 10**9)])
        i, t = deposit(p, rate_h, months, how, tax_permille)
        paid = p
    else:
        m = rng.choice([1, 10000, 100000, 300000, 500000, rng.randint(1, 10**7)])
        i, t = savings(m, rate_h, months, how, tax_permille)
        p, paid = m, m * months
    if i > 10**14:
        continue
    interest_cases.append({"kind": kind, "amount": p, "ratePercent": rate_h / 100, "months": months, "method": how,
                           "taxPercent": tax_permille / 10, "paid": paid, "interest": i, "tax": t})
OUT["interest"] = interest_cases

# ---------------------------------------------------------------- loans (Decimal, independent algorithm)
def final_balance(P, r, n, pay):
    bal = Decimal(P)
    for _ in range(n):
        bal = bal * (1 + r) - pay          # interest is added, then the payment is subtracted
    return bal

def solve_payment(P, r, n):
    if r == 0:
        return Decimal(P) / n
    lo, hi = Decimal(0), Decimal(P) * (1 + r)  # hi is always enough to pay everything at once
    for _ in range(300):                       # bisection on the payment that leaves a zero balance
        mid = (lo + hi) / 2
        if final_balance(P, r, n, mid) > 0:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2

loans = []
for _ in range(70):
    method = rng.choice(["equal-payment", "equal-principal", "bullet"])
    P = rng.choice([1000000, 10000000, 50000000, 100000000, 300000000, rng.randint(1, 10**9)])
    rate_h = rng.choice([0, 100, 350, 400, 450, 525, 699, 1200, rng.randint(0, 10000)])
    n = rng.choice([1, 2, 6, 12, 24, 36, 60, 120, 360, rng.randint(1, 600)])
    r = Decimal(rate_h) / 10000 / 12
    if method == "equal-payment":
        pay = solve_payment(P, r, n)
        total_interest = pay * n - P
        first = pay
        last = pay
    elif method == "equal-principal":
        bal = Decimal(P)
        total_interest = Decimal(0)
        first = last = None
        for k in range(1, n + 1):
            interest = bal * r
            payment = Decimal(P) / n + interest
            if k == 1: first = payment
            if k == n: last = payment
            total_interest += interest
            bal -= Decimal(P) / n
    else:
        total_interest = Decimal(P) * r * n
        first = Decimal(P) * r + (P if n == 1 else 0)   # a one-month loan repays everything at once
        last = Decimal(P) * r + P
    loans.append({"method": method, "principal": P, "ratePercent": rate_h / 100, "months": n,
                  "totalInterest": float(total_interest), "firstPayment": float(first), "lastPayment": float(last)})
OUT["loan"] = loans

# ---------------------------------------------------------------- statistics (Fraction, exact)
stats = []
for _ in range(80):
    n = rng.choice([1, 2, 3, 4, 5, 8, 15, 30, rng.randint(1, 200)])
    scale = rng.choice([1, 10, 100])
    values = [Fraction(rng.randint(-5000, 5000), scale) for _ in range(n)]
    if rng.random() < 0.4:
        values = [Fraction(rng.randint(0, 6), 1) for _ in range(n)]      # many repeats -> modes
    total = sum(values)
    mean = total / n
    ordered = sorted(values)
    median = ordered[n // 2] if n % 2 else (ordered[n // 2 - 1] + ordered[n // 2]) / 2
    counts = {}
    for v in values:
        counts[v] = counts.get(v, 0) + 1
    top = max(counts.values())
    modes = sorted(v for v, c in counts.items() if c == top) if top > 1 else []
    squares = sum((v - mean) ** 2 for v in values)
    pop = (Decimal(squares.numerator) / Decimal(squares.denominator) / n).sqrt()
    sample = (Decimal(squares.numerator) / Decimal(squares.denominator) / (n - 1)).sqrt() if n > 1 else None
    stats.append({
        "values": [float(v) for v in values], "count": n, "sum": float(total), "mean": float(mean), "median": float(median),
        "modes": [float(v) for v in modes], "min": float(ordered[0]), "max": float(ordered[-1]),
        "range": float(ordered[-1] - ordered[0]), "populationStdDev": float(pop),
        "sampleStdDev": None if sample is None else float(sample)})
OUT["stats"] = stats

# ---------------------------------------------------------------- time
def hm(minutes):
    return f"{minutes // 60}:{minutes % 60:02d}"

time_sums = []
for _ in range(60):
    parts = [rng.randint(0, 3000) for _ in range(rng.randint(1, 12))]
    time_sums.append({"inputs": [hm(m) for m in parts], "totalMinutes": sum(parts)})
OUT["timeSums"] = time_sums

shifts = []
for _ in range(120):
    start = rng.randint(0, 1439)
    end = rng.randint(0, 1439)
    # walk forward minute by minute until the end clock time is reached (independent of the subtraction formula)
    span = 0
    clock = start
    while clock != end:
        clock = (clock + 1) % 1440
        span += 1
    brk = rng.choice([0, 30, 60, 90, rng.randint(0, 120)])
    if brk > span:
        brk = span
    shifts.append({"start": f"{start // 60:02d}:{start % 60:02d}", "end": f"{end // 60:02d}:{end % 60:02d}",
                   "break": brk, "span": span, "worked": span - brk, "overnight": end < start})
OUT["shifts"] = shifts

with open("tests/fixtures/reference.json", "w", encoding="utf-8") as f:
    json.dump(OUT, f, ensure_ascii=False, indent=1)
print({k: len(v) for k, v in OUT.items()})
