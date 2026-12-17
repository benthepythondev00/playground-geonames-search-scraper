#!/usr/bin/env bash
set -eu
: "${APIFY_TOKEN:?Set APIFY_TOKEN first}"
curl --fail-with-body --silent --show-error --max-time 320 \
  -H "Authorization: Bearer $APIFY_TOKEN" \
  -H 'Content-Type: application/json' \
  --data-binary @- 'https://api.apify.com/v2/acts/benthepythondev~geonames-search-scraper/run-sync-get-dataset-items?memory=512&maxTotalChargeUsd=0.00905' <<'INPUT_JSON'
{
  "query": "berlin",
  "maxResults": 3
}
INPUT_JSON
