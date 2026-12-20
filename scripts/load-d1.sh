#!/usr/bin/env bash
set -euo pipefail
MODE="${1:-local}"
FLAG="--local"
if [ "$MODE" = "remote" ]; then
  FLAG="--remote"
fi
export WRANGLER_HIDE_BANNER=true
export CLOUDFLARE_ACCOUNT_ID="9808f7dc59c2806bcf687bb63691b24e"
export CI=true

echo "Applying migrations ($MODE)..."
npx wrangler d1 migrations apply senseocracy-db "$FLAG"

if [ "$MODE" = "local" ]; then
  echo "Loading combined local seed..."
  cat seed/*.sql > seed/_combined_local.sql
  npx wrangler d1 execute senseocracy-db --local --file="seed/_combined_local.sql" -y >/dev/null
  rm -f seed/_combined_local.sql
  echo "Done: loaded all seed batches into local D1."
else
  echo "Loading remote seed chunks..."
  mkdir -p seed/_chunks
  rm -f seed/_chunks/*.sql
  python3 -c "
import glob, os
files = sorted(f for f in glob.glob('seed/*.sql') if not os.path.basename(f).startswith('_'))
buf = []
size = 0
idx = 1
for f in files:
    txt = open(f).read()
    if buf and size + len(txt) > 850_000:
        open(f'seed/_chunks/chunk_{idx:02d}.sql', 'w').write('\n'.join(buf))
        idx += 1
        buf = []
        size = 0
    buf.append(txt)
    size += len(txt)
if buf:
    open(f'seed/_chunks/chunk_{idx:02d}.sql', 'w').write('\n'.join(buf))
print(f'Prepared {idx} remote chunks')
"
  for f in seed/_chunks/*.sql; do
    echo "  executing $f..."
    npx wrangler d1 execute senseocracy-db --remote --file="$f" -y >/dev/null
  done
  rm -rf seed/_chunks
  echo "Done: loaded all remote chunks into production D1."
fi
