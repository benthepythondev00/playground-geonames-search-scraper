const el = id => document.getElementById(id);
let format = 'input.json', generated, rows = data.rows, selected = 0;
const formats = {
  'input.json': ['JSON', 'Paste this object into the Actor’s JSON input on Apify. Starting a run incurs charges.'],
  'places.py': ['Python', 'Save places.py and run python3 places.py --dry-run. Set APIFY_TOKEN locally and omit --dry-run for a paid call. The first valid response writes a local success marker.'],
  'places.sh': ['cURL', 'Set APIFY_TOKEN in your shell. Run bash places.sh with cURL 7.76+ for one paid request.']
};

function download(name, text) {
  const blob = new Blob([text], {type: name.endsWith('json') ? 'application/json' : 'text/plain'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function refresh() {
  el('copied').textContent = '';
  el('copy').textContent = 'Copy ' + formats[format][0];
  el('help').textContent = formats[format][1];
  try {
    const req = requestFor({query:el('query').value, maxResults:el('count').valueAsNumber}, data.input, data.snapshot);
    generated = samples(req, data.template);
    el('code').textContent = generated[format];
    el('cap').textContent = '$' + req.cap;
    el('validation').textContent = '';
  } catch (error) {
    generated = null;
    el('validation').textContent = error.message;
    el('code').textContent = 'Correct the input to generate code.';
    el('cap').textContent = 'Unavailable';
  }
  el('copy').disabled = el('save').disabled = !generated;
}
function use(input) {
  const {body} = requestFor(input, data.input, data.snapshot);
  el('query').value = body.query;
  el('count').value = body.maxResults;
  refresh();
}
el('query').oninput = el('count').oninput = refresh;
el('reset').onclick = () => use({});
el('paste').onclick = () => {
  el('err').textContent = '';
  el('raw').value = generated?.['input.json'] || '';
  el('dialog').showModal();
  el('raw').select();
};
el('dialog').querySelector('form').onsubmit = event => {
  if (event.submitter.value === 'cancel') return;
  try { use(JSON.parse(el('raw').value)); }
  catch (error) {
    event.preventDefault();
    el('err').textContent = error instanceof SyntaxError ? 'Check the JSON quotes, commas and braces.' : error.message;
  }
};
const tabs = document.querySelectorAll('[data-file]');
for (const tab of tabs) tab.onclick = () => {
  format = tab.dataset.file;
  for (const other of tabs) other.setAttribute('aria-pressed', String(other === tab));
  refresh();
  el('code').scrollTop = 0;
};
el('save').onclick = () => download(format, generated[format]);
el('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(generated[format]);
    el('copied').textContent = 'Copied';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(el('code'));
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    el('copied').textContent = 'Selected. Use your device’s Copy command.';
  }
};
el('schema').onchange = () => {
  el('definition').textContent = JSON.stringify(data[el('schema').value], null, 2);
  el('definition').scrollTop = 0;
};
el('schema').onchange();
use({});

// Plate carrée projection for the reference land and the imported WGS84 points.
const x = lon => 360 + lon * 2;
const y = lat => 180 - lat * 2;
el('land').setAttribute('d', data.land.map(ring => 'M' + ring.map(([lon,lat]) =>
  [x(lon).toFixed(2), y(lat).toFixed(2)].join(',')).join('L') + 'Z').join(''));
function showFields() {
  const row = rows[selected];
  const needle = el('search').value.toLowerCase().trim();
  const view = data.dataset.views.overview.transformation.fields;
  const keys = Object.keys(data.row.properties);
  const fields = keys.filter(k => (k + ' ' + data.row.properties[k].type[0]).includes(needle));
  el('values').replaceChildren();
  for (const k of fields) {
    const tr = el('values').insertRow();
    const label = k + (view.includes(k) ? '' : ' *');
    const value = Object.hasOwn(row,k) ? JSON.stringify(row[k]) : 'absent';
    for (const text of [label, data.row.properties[k].type[0], value])
      tr.insertCell().textContent = text;
  }
  el('fields').textContent = fields.length + ' of ' + keys.length +
    ' observed fields. * Outside the Store’s ' + view.length + '-field overview. Types are inferred and values can be null.';
}
function selectPlace() {
  selected = Number(el('choice').value);
  const r = rows[selected];
  const cx = x(r.longitude), cy = y(r.latitude);
  el('cross').setAttribute('d', 'M0 ' + cy + 'H720M' + cx + ' 0V360');
  el('pin').setAttribute('cx', cx);
  el('pin').setAttribute('cy', cy);
  el('coords').textContent = r.latitude.toFixed(5) + '°, ' + r.longitude.toFixed(5) + '°  /  ID ' + r.geoname_id;
  el('map').setAttribute('aria-label', r.name + ', latitude and longitude ' + el('coords').textContent);
  showFields();
}
function showRows(next) {
  rows = places(next);
  el('choice').replaceChildren();
  el('dots').replaceChildren();
  rows.forEach((r, i) => {
    const title = [r.name, r.admin1, r.country_code].filter(v => typeof v === 'string' && v).join(', ');
    el('choice').add(new Option(title + ' (' + r.geoname_id + ')', i));
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    for (const [k,v] of Object.entries({cx:x(r.longitude),cy:y(r.latitude),r:3.5,fill:'#fff'}))
      dot.setAttribute(k, v);
    el('dots').append(dot);
  });
  const demo = rows === data.rows;
  el('res').textContent = demo ? 'Which Berlin?' : 'Your places';
  el('origin').textContent = demo ? 'Three saved results from 24 Nov 2026. Editing the request leaves this sample unchanged.'
    : rows.length + (rows.length === 1 ? ' local record.' : ' local records.') + ' The map and export use your file.';
  el('restore').hidden = demo;
  el('feedback').textContent = el('search').value = '';
  selectPlace();
}
el('choice').onchange = selectPlace;
el('search').oninput = showFields;
el('restore').onclick = () => showRows(data.rows);
el('load').onclick = () => el('file').click();
el('file').onchange = async () => {
  const file = el('file').files[0];
  if (!file) return;
  try {
    if (file.size > 5000000) throw Error('Choose a JSON file smaller than 5 MB.');
    showRows(JSON.parse(await file.text()));
  } catch (error) {
    el('feedback').textContent = (error instanceof SyntaxError ? 'Choose a JSON array exported from Apify.' : error.message)
      + ' The previous results are still shown.';
  } finally { el('file').value = ''; }
};
el('export').onclick = () => download('places.geojson', JSON.stringify(geoJSON(rows), null, 2));
showRows(data.rows);

// File downloads stay offline. Only a hosted HTTPS copy can load the campaign tag.
if (location.protocol === 'https:') {
  const tags = {};
  const params = new URLSearchParams(location.search);
  const keys = ['gclid','utm_source','utm_medium','utm_campaign','utm_term','utm_content'];
  const store = new URL(el('store').href);
  for (const key of keys) {
    let value = params.get(key);
    try {
      if (value) localStorage.setItem('geo.' + key, value.slice(0,200));
      else value = localStorage.getItem('geo.' + key);
    } catch { /* Storage is optional. */ }
    if (value) store.searchParams.set(key, tags[key] = value.slice(0,200));
  }
  el('store').href = store.href;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({'gtm.start':Date.now(), event:'gtm.js', ...tags});
  el('store').addEventListener('click', () => window.dataLayer.push({event:'apify_handoff', ...tags}));
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-PQG7BMFT';
  document.head.append(script);
}
