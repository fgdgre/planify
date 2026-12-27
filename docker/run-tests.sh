#!/bin/sh
pnpm exec vitest run & unit=$!
pnpm exec deno test --no-lock --node-modules-dir=none --allow-env=SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY,GOOGLE_CLIENT_ID,GOOGLE_CLIENT_SECRET supabase/functions/_shared/ & functions=$!
wait $unit; a=$?
wait $functions; b=$?
E2E_STATIC=1 pnpm exec playwright test; c=$?
echo "unit tests: $a, function tests: $b, browser tests: $c (0 means passed)"
[ $((a + b + c)) -eq 0 ]
