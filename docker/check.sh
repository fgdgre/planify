#!/bin/sh
set -e
api=http://localhost:${PLANIFY_API_PORT:-54321}
key=$(sed -n 's/^  anon-key: &anon-key //p' compose.yaml)
token=$(curl -sf "$api/auth/v1/token?grant_type=password" -H "apikey: $key" -H 'Content-Type: application/json' \
  -d '{"email":"demo@planify.local","password":"planify-demo-1"}' | sed 's/.*"access_token":"\([^"]*\)".*/\1/')
events=$(curl -sf "$api/rest/v1/calendar_events?select=id" -H "apikey: $key" -H "Authorization: Bearer $token" | grep -o '"id"' | wc -l)
strangers=$(curl -s "$api/rest/v1/calendar_events?select=id" -H "apikey: $key" -H "Authorization: Bearer $key" | grep -c '"id"' || true)
live=$(curl -s -o /dev/null -w '%{http_code}' "$api/realtime/v1/websocket")
functions=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$api/functions/v1/google-sync-events" -H "Authorization: Bearer $token" -H 'Content-Type: application/json' -d '{}')
echo "live notifications answer $live, functions answer $functions"
echo "the example person sees $events events, a visitor sees $strangers"
[ "$events" -ge 10 ] && [ "$strangers" -eq 0 ] && [ "$live" -lt 500 ] && [ "$functions" -lt 500 ]
