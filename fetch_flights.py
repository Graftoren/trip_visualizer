#!/usr/bin/env python3
"""
Fetches cheapest one-way flight fares from Travelpayouts for every
origin airport -> destination airport pair used by Trip Visualizer,
and writes them to flights.json (which the site reads directly -
same origin, so no CORS issues).

Run by GitHub Actions every 6 hours. Token comes from the
TRAVELPAYOUTS_TOKEN environment variable (repo secret).

Keep ORIGIN_CODES and DEST_CODES in sync with index.html.
"""

import json
import os
import sys
import time
import urllib.request
import urllib.error
from datetime import datetime, timezone

ORIGIN_CODES = ["RDU", "JFK", "ISP"]

DEST_CODES = [
    "IAD", "ORF", "PHF", "DCA", "ESN", "TYS", "ROA", "BWI",
    "MDT", "PHL", "PIT", "AVP", "AVL", "CLT", "ILM", "EWN",
]

API_URL = (
    "https://api.travelpayouts.com/v2/prices/latest"
    "?origin={origin}&destination={dest}"
    "&one_way=true&currency=usd&token={token}"
)

DELAY_SECONDS = 1.2  # be polite to the API (~300 req/window limit)


def fetch_fare(origin, dest, token):
    url = API_URL.format(origin=origin, dest=dest, token=token)
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        print(f"  {origin}->{dest}: HTTP {e.code}", file=sys.stderr)
        return None
    except Exception as e:
        print(f"  {origin}->{dest}: {e}", file=sys.stderr)
        return None

    fares = data.get("data") or []
    if not fares:
        return None

    # Travelpayouts returns 'value' as the price field; 'price' is a fallback
    cheapest = min(fares, key=lambda f: f.get("value") or f.get("price") or float("inf"))
    price = cheapest.get("value") or cheapest.get("price")
    if price is None:
        return None

    return {
        "price": round(float(price)),
        "found_at": cheapest.get("found_at", ""),
    }


def main():
    token = os.environ.get("TRAVELPAYOUTS_TOKEN", "").strip()
    if not token:
        print("ERROR: TRAVELPAYOUTS_TOKEN env var is not set", file=sys.stderr)
        sys.exit(1)

    fares = {}
    total = len(ORIGIN_CODES) * len(DEST_CODES)
    done = 0

    for origin in ORIGIN_CODES:
        for dest in DEST_CODES:
            if origin == dest:
                continue
            done += 1
            result = fetch_fare(origin, dest, token)
            if result:
                fares[f"{origin}->{dest}"] = result
                print(f"[{done}/{total}] {origin}->{dest}: ${result['price']}")
            else:
                print(f"[{done}/{total}] {origin}->{dest}: no data")
            time.sleep(DELAY_SECONDS)

    output = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "source": "travelpayouts",
        "fares": fares,
    }

    with open("flights.json", "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2)

    print(f"\nWrote {len(fares)} fares to flights.json")


if __name__ == "__main__":
    main()
