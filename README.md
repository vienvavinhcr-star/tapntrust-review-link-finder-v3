# TapNTrust Review Link Finder v3.1.0

This version replaces the Google `PlaceAutocompleteElement` widget with the
programmatic **Autocomplete Data API** from the Maps JavaScript Places library.

## Why v3 is different

The search field and suggestion list are now controlled by the app itself.
This makes errors visible and avoids a silent autocomplete dropdown failure.

It uses:
- Maps JavaScript API
- Places API (New)
- `AutocompleteSuggestion.fetchAutocompleteSuggestions()`
- `PlacePrediction.toPlace()`
- `Place.fetchFields()`
- `googleMapsLinks.writeAReviewURI`

## Deploy on GitHub Pages

Replace the old repository files with the files in this folder, preserving
the `assets/` folder.

Important: upload the **contents** of this folder, not the ZIP itself.

After GitHub Pages deploys, open the app and go to:

Settings → **Reset app cache**

Use this once after upgrading from v1/v2 so the old service worker cannot
serve stale JavaScript.

## Google Cloud

Enable:
1. Maps JavaScript API
2. Places API (New)
3. Billing on the same Google Cloud project

The browser API key should have HTTP referrer restrictions matching the site.

For the current GitHub Pages deployment, use both the page root and wildcard,
for example:

- `https://YOUR-USERNAME.github.io/tapntrust-review-link-finder/`
- `https://YOUR-USERNAME.github.io/tapntrust-review-link-finder/*`

API restrictions:
- Maps JavaScript API
- Places API (New)

## Troubleshooting

Expand **Diagnostics** at the bottom of the app.

It shows:
- exact current site path
- whether an API key is saved
- whether Maps JavaScript loaded
- whether Places loaded
- the last Google error

If search still fails, send a screenshot of the Diagnostics section.
Do NOT send the API key itself.
