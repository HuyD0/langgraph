#!/bin/sh
# Regenerate from the same public lessons as the web page before opening Xcode.
set -eu
cd "$(dirname "$0")/.."
if ! node -e 'const path="./scripts/skulpt-check/";
    if (require(path+"package.json").dependencies.skulpt !==
        require(path+"node_modules/skulpt/package.json").version) process.exit(1)' 2>/dev/null; then
    npm install --prefix scripts/skulpt-check --ignore-scripts --no-package-lock --no-fund --no-audit
fi
uv run python ios/prepare.py
spec=ios/project.yml
if [ -f dist/ios/Coach.json ]; then spec=ios/coach.yml; fi
xcodegen generate --spec "$spec"
