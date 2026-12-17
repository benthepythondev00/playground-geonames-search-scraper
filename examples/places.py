"""Generate places with Apify. Use --dry-run to inspect without a charge."""
import argparse
import json
import os
from pathlib import Path
import sys
from urllib.request import Request, urlopen

URL = "https://api.apify.com/v2/acts/benthepythondev~geonames-search-scraper/run-sync-get-dataset-items?memory=512&maxTotalChargeUsd=0.00905"
BODY = {
  "query": "berlin",
  "maxResults": 3
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    if args.dry_run:
        print(json.dumps({"url": URL, "input": BODY}))
        return
    token = os.environ.get("APIFY_TOKEN")
    if not token:
        parser.error("Set APIFY_TOKEN in your environment or use --dry-run.")
    req = Request(URL, data=json.dumps(BODY).encode(),
                  headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
    try:
        with urlopen(req, timeout=320) as response:
            rows = json.load(response)
    except (OSError, ValueError):
        sys.exit("No valid response. Check Apify run history before retrying to avoid duplicate charges.")
    if not isinstance(rows, list) or not rows or not all(
        isinstance(r, dict) and isinstance(r.get("geoname_id"), int) and r.get("name")
        and all(isinstance(r.get(k), (int, float)) for k in ("latitude", "longitude"))
        for r in rows
    ):
        sys.exit("No usable place rows. Check the query and Apify run log.")
    print(json.dumps(rows, ensure_ascii=False, indent=2))
    marker = Path.home() / ".geonames-search-first-success"
    try:
        with marker.open("x") as f:
            f.write("first_successful_api_call\n")
        print("first_successful_api_call", file=sys.stderr)
    except FileExistsError:
        pass
    except OSError:
        print("Could not save local success marker.", file=sys.stderr)


if __name__ == "__main__":
    main()
