#!/usr/bin/env bash
# Build the site and publish dist/ to the gh-pages branch (GitHub Pages: deploy from branch).
set -euo pipefail
cd "$(dirname "$0")/.."
npm test
npm run build
touch dist/.nojekyll
remote="$(git remote get-url origin)"
tmp="$(mktemp -d)"
cp -R dist/. "$tmp"
cd "$tmp"
git init -q -b gh-pages
git config user.name "$(git -C "$OLDPWD" config user.name)"
git config user.email "$(git -C "$OLDPWD" config user.email)"
git add -A
git commit -qm "Deploy $(date -u +%Y-%m-%dT%H:%MZ)"
git push -q -f "$remote" gh-pages
cd - >/dev/null
rm -rf "$tmp"
echo "Published to gh-pages."
