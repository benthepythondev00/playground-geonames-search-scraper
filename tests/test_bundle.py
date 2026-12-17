import contextlib
import io
import json
import os
from pathlib import Path
import re
import runpy
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "examples/places.py"
ROWS = json.loads((ROOT / "examples/berlin.json").read_text())


class Samples(unittest.TestCase):
    def test_build_evidence(self):
        row = json.loads((ROOT / "schema/row.json").read_text())["properties"]
        overview = json.loads((ROOT / "schema/dataset.json").read_text())["views"]["overview"]
        self.assertEqual(len(row), 17)
        self.assertEqual(set(row) - set(overview["transformation"]["fields"]),
                         {"toponym_name", "feature_class", "timezone", "elevation", "query"})
        for place in ROWS:
            self.assertEqual(set(place), set(row))
            self.assertEqual(place["query"], "berlin")
            self.assertEqual(place["geonames_url"], "https://www.geonames.org/" + str(place["geoname_id"]))

    def test_metadata(self):
        html = (ROOT / "index.html").read_text()
        meta = json.loads(re.search(r'application/ld\+json">(.*?)</script>', html, re.S)[1])
        self.assertIn(meta["about"]["url"], (ROOT / "README.md").read_text())
        self.assertNotRegex(html, r'__(STYLE|SCRIPT|FONT)__')
        self.assertIn("GTM-PQG7BMFT", html)

    def test_replay_and_measure_once(self):
        def replay(request, timeout):
            self.assertEqual(request.get_header("Authorization"), "Bearer fixture")
            self.assertIn("/run-sync-get-dataset-items?memory=512&maxTotalChargeUsd=0.00905", request.full_url)
            self.assertEqual(json.loads(request.data), {"query": "berlin", "maxResults": 3})
            return io.BytesIO(json.dumps(ROWS).encode())

        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, HOME=tmp, APIFY_TOKEN="fixture"), \
                patch("sys.argv", [str(SCRIPT)]), patch("urllib.request.urlopen", replay):
            for first in [True, False]:
                out, err = io.StringIO(), io.StringIO()
                with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
                    runpy.run_path(str(SCRIPT),run_name="__main__")
                self.assertEqual(json.loads(out.getvalue()), ROWS)
                self.assertEqual("first_successful_api_call" in err.getvalue(), first)
                self.assertNotIn("fixture", out.getvalue() + err.getvalue())

    def test_empty_response_is_not_first_use(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, HOME=tmp, APIFY_TOKEN="fixture"), \
                patch("sys.argv", [str(SCRIPT)]), patch("urllib.request.urlopen",return_value=io.BytesIO(b"[]")):
            with self.assertRaises(SystemExit):
                runpy.run_path(str(SCRIPT),run_name="__main__")
            self.assertFalse(list(Path(tmp).iterdir()))
