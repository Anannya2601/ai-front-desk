#!/usr/bin/env bash
# Rebuild the two deployable bundles:
#   dist/worker.js      — Worker entrypoint for Freebuff Sites (sites.manifest.json)
#   docs/               — static demo for GitHub Pages (engine runs in the tab)
set -euo pipefail
cd "$(dirname "$0")"

BUN="${FREEBUFF_BUN:-bun}"
mkdir -p dist docs

"$BUN" build worker.mjs --outfile dist/worker.js --format=esm --target=browser
"$BUN" build worker.mjs --outfile docs/demo-worker.js --format=esm --target=browser

cp public/styles.css public/app.js public/okghumo-logo.png docs/
sed -e 's|href="/styles.css"|href="./styles.css"|' \
    -e 's|<script src="/app.js" type="module"></script>|<script src="./demo-boot.js" type="module"></script>\n    <script src="./app.js" type="module"></script>|' \
    public/index.html > docs/index.html
touch docs/.nojekyll

echo "built dist/worker.js and docs/"
