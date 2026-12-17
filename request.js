'use strict';

function requestFor(input, schema, snapshot) {
  if (!input || Array.isArray(input) || typeof input !== 'object')
    throw Error('Use a JSON object with query and maxResults.');
  if (Object.keys(input).some(k => !Object.hasOwn(schema.properties, k)))
    throw Error('Only query and maxResults are supported. Remove extra keys.');
  const fields = schema.properties;
  const query = Object.hasOwn(input, 'query') ? input.query : fields.query.default;
  const n = Object.hasOwn(input, 'maxResults') ? input.maxResults : fields.maxResults.default;
  if (typeof query !== 'string' || !query.trim() || /[\x00-\x1f]/.test(query))
    throw Error('Enter a place name without control characters.');
  if (!Number.isInteger(n) || n < fields.maxResults.minimum || n > fields.maxResults.maximum)
    throw Error('Use a whole number from 1 to 1,000 for maxResults.');
  const body = {query: query.trim(), maxResults: n};
  const prices = snapshot.pricing;
  const cap = ((Math.round(prices['apify-actor-start'].FREE * 1e5)
    + n * Math.round(prices['apify-default-dataset-item'].FREE * 1e5)) / 1e5).toFixed(5);
  const url = 'https://api.apify.com/v2/acts/' + snapshot.actor.replace('/', '~')
    + '/run-sync-get-dataset-items?memory=' + snapshot.memory + '&maxTotalChargeUsd=' + cap;
  return {body, cap, url};
}

function samples(request, template) {
  const json = JSON.stringify(request.body, null, 2);
  // A quoted heredoc keeps shell metacharacters, including apostrophes, literal.
  const shell = [
    '#!/usr/bin/env bash', 'set -eu',
    ': "${APIFY_TOKEN:?Set APIFY_TOKEN first}"',
    'curl --fail-with-body --silent --show-error --max-time 320 \\',
    '  -H "Authorization: Bearer $APIFY_TOKEN" \\',
    "  -H 'Content-Type: application/json' \\",
    "  --data-binary @- '" + request.url + "' <<'INPUT_JSON'",
    json, 'INPUT_JSON', ''
  ].join('\n');
  return {'input.json': json + '\n', 'places.sh': shell,
    'places.py': template.replace('__URL__', request.url).replace('__BODY__', () => json)};
}

function places(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 1000)
    throw Error('Choose a JSON array with 1 to 1,000 place rows.');
  rows.forEach((r, i) => {
    if (!r || typeof r.name !== 'string' || !r.name.trim() ||
        !Number.isSafeInteger(r.geoname_id) || r.geoname_id <= 0 ||
        !Number.isFinite(r.latitude) || Math.abs(r.latitude) > 90 ||
        !Number.isFinite(r.longitude) || Math.abs(r.longitude) > 180)
      throw Error('Row ' + (i + 1) + ' needs a name, positive geoname_id and valid numeric coordinates.');
  });
  return rows;
}

function geoJSON(rows) {
  return {type:'FeatureCollection', features:places(rows).map(({latitude, longitude, ...properties}) =>
    ({type:'Feature', geometry:{type:'Point', coordinates:[longitude, latitude]}, properties}))};
}

if (typeof module !== 'undefined') module.exports = {requestFor, samples, places, geoJSON};
