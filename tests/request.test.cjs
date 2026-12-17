const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const {requestFor, samples, geoJSON, places} = require('../request.js');
const req = obj => requestFor(obj, require('../schema/input.json'), require('../schema/snapshot.json'));
const rows = require('../examples/berlin.json');

test('schema defaults, min and max caps', () => {
  assert.deepEqual(req({}).body, require('../examples/input.json'));
  assert.equal(req({}).cap, '0.00905');
  assert.equal(req({maxResults:1}).cap, '0.00305');
  assert.equal(req({maxResults:1000}).cap, '3.00005');
});
test('reject accidental defaults and unsupported filters', () => {
  for (const bad of [[], null, true, {country:'DE'}, {query:null}, {query:'   '}, {query:42},
    ...[0,1001,-1,1.1,'3',null,true].map(maxResults => ({maxResults}))])
    assert.throws(() => req(bad));
});
test('Bash literal input and Python preserve Unicode and metacharacters', () => {
  const request = req({query:"L'Haÿ `echo bad` $(echo bad) $& \\ \"町\""});
  const code = samples(request, fs.readFileSync('sample.py.in','utf8'));
  const sh = spawnSync('bash', ['-c', 'curl() { cat; }\n'+code['places.sh']],
    {encoding:'utf8', env:{PATH:process.env.PATH, APIFY_TOKEN:'fixture'}});
  assert.equal(sh.status,0);
  assert.deepEqual(JSON.parse(sh.stdout),request.body);
  const py = spawnSync('python3',['-','--dry-run'],{input:code['places.py'],encoding:'utf8'});
  assert.equal(py.status,0);
  assert.deepEqual(JSON.parse(py.stdout).input,request.body);
});
test('Berlin sample stays identifiable and GeoJSON uses longitude first', () => {
  assert.equal(places(rows),rows);
  const out = geoJSON(rows);
  assert.equal(out.features.length,3);
  assert.deepEqual(out.features[0].geometry.coordinates,[13.41053,52.52437]);
  assert.equal(out.features[1].properties.geoname_id,5083330);
  assert.equal(out.features[2].properties.admin1,'New Jersey');
});
test('bad files cannot silently drop points', () => {
  for (const bad of [[], {}, [null], [rows[0],{}], [{...rows[0],latitude:null}],
    [{...rows[0],longitude:-181}], [{...rows[0],geoname_id:0}]])
    assert.throws(() => geoJSON(bad));
});
