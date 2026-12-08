#!/usr/bin/env bash
# Publish dist/ (and only dist/) to the gh-pages branch. No workflow file is used.
# Usage: npm run build && bash scripts/publish-pages.sh
set -euo pipefail
[ -f dist/index.html ] || { echo "dist/ missing: run npm run build first (base path /Cohort-Generic/)"; exit 1; }
remote=$(git remote get-url origin)
tmp=$(mktemp -d)
cp -R dist/. "$tmp/"
touch "$tmp/.nojekyll"
cd "$tmp"
git init -q -b gh-pages
git add -A
git commit -q -m "Publish dashboard build"
git push -q --force "$remote" gh-pages
echo "Published. URL: https://mhdyaseensidhik.github.io/Cohort-Generic/"
