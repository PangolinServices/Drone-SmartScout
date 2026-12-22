#!/bin/bash
# Keep the reproducibility build unprivileged. Never pass a Cloudflare token.
set -euo pipefail
p=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$p/../.." && pwd)
test "$(node -p 'process.versions.node')" = "24.24.0"
test "$(node -p "require('$p/tooling/node_modules/wrangler/package.json').version")" = '4.174.0'
test "$(node -p "require('$p/sites/hosted/node_modules/oauth4webapi/package.json').version")" = '3.8.9'
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
mkdir "$tmp/home"
env -i HOME="$tmp/home" PATH="$PATH" CI=true NODE_OPTIONS="--require=$p/tooling/block-network.cjs" node --test "$p/sites/hosted/hosted.test.mjs"
env -i PATH="$PATH" HOME="$tmp/home" CI=true WRANGLER_SEND_METRICS=false WRANGLER_HIDE_BANNER=true NODE_OPTIONS="--require=$p/tooling/block-network.cjs" node "$p/tooling/node_modules/wrangler/bin/wrangler.js" deploy --dry-run --config "$p/sites/hosted/build-only/wrangler.json" --outdir "$tmp/output"
cmp "$tmp/output/entry.js" "$root/deploy/stage/release-entry.js"
python3 -I -S -B - "$tmp/output/entry.js" "$root/deploy/stage/release.json" <<'PY'
import hashlib,json,sys
from pathlib import Path
data=Path(sys.argv[1]).read_bytes()
m=json.loads(Path(sys.argv[2]).read_bytes())
if len(data)!=m['module_size'] or hashlib.sha256(data).hexdigest()!=m['module_sha256']:
 sys.exit('Release manifest does not describe the reproduced module')
print('Exact reviewed Worker reproduced. No Cloudflare account or provider used.')
PY
