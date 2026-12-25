#!/bin/sh
types="$(git rev-parse --show-toplevel)/app/shared/api/supabase/types/database.ts"
work="$(mktemp -d)"
trap 'rm -rf "${work:?}"' EXIT

if ! (cd "$work" && supabase gen types typescript --project-id piqouitlhtmlnvyzvftd --schema public > fresh.ts 2> error.txt) || [ ! -s "$work/fresh.ts" ]; then
  echo "Could not read the live database, so the types were left as they are. Run 'supabase login' if you are signed out."
  [ "$1" = "--check" ] && exit 0
  tail -3 "$work/error.txt"
  exit 1
fi

if [ "$1" = "--check" ]; then
  cmp -s "$work/fresh.ts" "$types" && exit 0
  echo "! database.ts differs from the live database. Run 'pnpm db:types' and commit it."
  echo "  If this branch has a migration that is not live yet, this is expected."
  exit 0
fi

cp "$work/fresh.ts" "$types"
echo "database.ts now matches the live database."
