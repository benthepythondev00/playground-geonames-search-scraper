# GeoNames Search JSON schema explorer for Apify

Which Berlin did your geocoder return? Compare three places named Berlin on a map, inspect a saved Apify response and turn a JSON dataset into GeoJSON. Developers and GIS analysts can use the explorer offline before running [Geonames Search Scraper on Apify](https://apify.com/benthepythondev/geonames-search-scraper).

## Open the explorer

1. [Download the ZIP](https://github.com/benthepythondev00/playground-geonames-search-scraper/archive/refs/heads/main.zip), extract it and open **index.html** in a modern browser. The file includes the font, map and example data. No installation or token is needed.
2. Select a place under **Which Berlin?** Compare the IDs below. Filter the result fields by name or type. The sample stays fixed when you edit a request.
3. Choose **Open results** to inspect your own Apify JSON array of 1 to 1,000 places up to 5 MB. Each row needs a name, positive integer geoname_id and numeric latitude and longitude. **Export GeoJSON** writes all points in longitude, latitude order and preserves other fields as properties.

![GeoNames request with a three-row cap beside Berlin on the world map](explorer.png)

## What does a GeoNames search return?

[The saved response](examples/berlin.json) comes from an Apify API run on 24 November 2026 with build 1.0.3. All three rows have the same name. Join on geoname_id to avoid merging distinct places.

| Country and region | geoname_id | latitude | longitude |
| --- | ---: | ---: | ---: |
| Germany, State of Berlin | 2950159 | 52.52437 | 13.41053 |
| US, New Hampshire | 5083330 | 44.46867 | -71.18508 |
| US, New Jersey | 4500771 | 39.79123 | -74.92905 |

The [dataset overview](schema/dataset.json) selects 12 fields. Raw JSON also included toponym_name, feature_class, timezone, elevation and query. The [17-field reference](schema/row.json) describes observed types. Values can be null, as feature_class was here. The [output schema](schema/output.json) links to dataset items. Future matches and population values may differ.

## How do I build a request?

Use **Import JSON** or edit the fields. The [input schema](schema/input.json) defaults to the following request.

```json
{"query":"berlin","maxResults":3}
```

The explorer rejects blank searches and extra keys. Use an integer from 1 to 1,000 for maxResults. It limits rows and cannot guarantee a count. The Actor can fall back to Open-Meteo geocoding, which requests at most 100 results. To narrow ambiguous matches, filter the returned country_code and admin1 locally.

### How much does a call cost?

The offline explorer is free. On 17 December 2026, Apify’s Free tier charged $0.00005 per start at 512 MB plus $0.003 per saved result. The Python and cURL examples set maxTotalChargeUsd to $0.00905 for three rows. Copying JSON alone sets only the Actor inputs. Check [current pricing](https://apify.com/benthepythondev/geonames-search-scraper/pricing) before running.

### Run a Python or cURL example

From the extracted folder, preview the Python request with no network access.

```sh
python3 examples/places.py --dry-run
```

For a paid run, set APIFY_TOKEN in your local environment using [Apify’s authentication instructions](https://docs.apify.com/api/v2#authentication). Keep it out of the browser and source files. Choose **one** command. Each sends a new request.

```sh
python3 examples/places.py > places.json
# Alternatively, with Bash and curl 7.76 or later
bash examples/places.sh > places.json
```

Open places.json in the explorer. If a call times out, check your Apify runs before retrying. Python writes first_successful_api_call to stderr and a local ~/.geonames-search-first-success marker once per home directory after receiving usable rows. This signal stays on your machine. The cURL sample only returns the response.

## Rebuild and verify

Use Python 3.10+ and Node.js 20+ from the extracted directory. No package install is needed.

```sh
python3 build.py
node --test tests/request.test.cjs
python3 -m unittest discover -s tests
```

The local file runs offline. If served over HTTPS, the page loads Google Tag Manager and passes campaign parameters to the Actor link. The tool has no signup or checkout.

Code is [MIT licensed](LICENSE). Normalized place data is from [GeoNames](https://www.geonames.org/export/) under CC BY, including possible [Open-Meteo](https://open-meteo.com/en/docs/geocoding-api) fallback data. Retain attribution when sharing it. The simplified land outlines use [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) public domain 1:110m land. IBM Plex Sans is supplied under the [SIL Open Font License](OFL.txt). This independent tool is unaffiliated with GeoNames.
