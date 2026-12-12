#!/usr/bin/env python3
"""
Generates tests/fixtures/loan-extreme.json: equal-payment (원리금균등) results for high annual rates and
long terms, computed with exact Fraction arithmetic (independent of the JavaScript code).
These cases are where a naive floating-point schedule loses precision.

Run:  python3 tools/generate-loan-extreme-fixtures.py
"""
import json
from fractions import Fraction

cases = []
for principal in [1, 999, 100_000_000, 123_456_789, 1_000_000_000_000]:
    for rate in ["20", "50", "60", "70", "80", "90", "99.99", "100"]:
        for months in [120, 320, 360, 480, 600]:
            r = Fraction(rate) / 100 / 12
            pay = principal * r / (1 - (1 + r) ** -months)
            balance = Fraction(principal)
            interest_by_month = {}
            balance_by_month = {}
            total_interest = Fraction(0)
            for month in range(1, months + 1):
                interest = balance * r
                balance = balance - (pay - interest)
                total_interest += interest
                interest_by_month[month] = interest
                balance_by_month[month] = balance
            mid = months // 2
            cases.append({
                "principal": principal,
                "ratePercent": float(Fraction(rate)),
                "months": months,
                "monthlyPayment": float(pay),
                "totalInterest": float(total_interest),
                "firstInterest": float(interest_by_month[1]),
                "midMonth": mid,
                "midInterest": float(interest_by_month[mid]),
                "midBalance": float(balance_by_month[mid]),
                "lastInterest": float(interest_by_month[months]),
            })

with open("tests/fixtures/loan-extreme.json", "w") as handle:
    json.dump(cases, handle, ensure_ascii=False, indent=1)
print(len(cases), "cases written")
