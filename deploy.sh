#!/bin/sh
# Publish the ride to Spacefast.
# Vite builds the ride into build/ (with public/: textures, course data, the phone page and the shifter's laptop
# script). dist/ is build/ plus the phone shifter's relay from remote/ (a small server on Spacefast's Zero runtime).
# Spacefast builds it on its own servers, which needs dist/ to be a git repository, so dist/.git is kept between
# publishes, as is dist/.spacefast, which links dist/ to the live space.
#   ./deploy.sh "message"     publish and make it live
# Every publish goes live straight away. (Asking for a preview did not stop a build from the main branch going live.)
# Nothing is published unless npm run verify passes. The version that was live before each publish is noted in
# deploy.log. To undo a bad publish, from dist/:  sf rollback vN --yes   (N from deploy.log)
set -e
cd "$(dirname "$0")"
npm ci
npx playwright install chromium
npm run verify              # types, lint, unit tests, build and the end-to-end tests: nothing goes live unless all pass
mkdir -p dist
live_before=$(cd dist && sf versions inspect --json 2>&1 || echo unknown)
echo "$(date -u +%FT%TZ) live before: $live_before" >> deploy.log
find dist -mindepth 1 -maxdepth 1 ! -name .spacefast ! -name .git -exec rm -rf {} +
cp -R build/. dist/
mkdir -p dist/server
cp remote/sf.jsonc remote/package.json dist/
cp remote/server/index.ts dist/server/
printf 'node_modules/\n.spacefast/\n' > dist/.gitignore
cd dist
[ -d .git ] || git init -q -b main
git add -A
git -c user.name="deploy" -c user.email="deploy@localhost" commit -q -m "${1:-Update}" --allow-empty
sf publish . --remote -y -m "${1:-Update}" --wait
cd ..
# the published site, checked like the build was; a failure here does not roll back on its own (a flaky check
# could undo a good version), it says how to
if ! TARGET=live npx playwright test --project=gate e2e/smoke.spec.ts; then
  echo "The live site fails its smoke test. To go back, from dist/:  sf rollback vN --yes   (N in: $live_before)" >&2
  exit 1
fi
