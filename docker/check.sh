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
browsers=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$api/functions/v1/browser-link" -H "Authorization: Bearer $token" -H 'Content-Type: application/json' -d '{"action":"status"}')
idea() { curl -s -o /dev/null -w '%{http_code}' -X POST "$api/rest/v1/visitor_ideas" -H "apikey: $key" -H "Authorization: Bearer $1" -H 'Content-Type: application/json' -H 'Prefer: return=minimal' -d "$2"; }
sent=$(idea "$key" '{"message":"Show the weather"}')
empty=$(idea "$key" '{"message":"   "}')
forged=$(idea "$key" '{"message":"Old idea","created_at":"2020-01-01T00:00:00Z"}')
read=$(curl -s -o /dev/null -w '%{http_code}' "$api/rest/v1/visitor_ideas?select=message" -H "apikey: $key" -H "Authorization: Bearer $key")
count=1; while [ $count -lt 20 ]; do idea "$key" '{"message":"One more"}' >/dev/null; count=$((count + 1)); done
flood=$(idea "$key" '{"message":"One too many"}')
echo "a visitor sends an idea: $sent, an empty one: $empty, a forged one: $forged, reads ideas: $read, the 21st in an hour: $flood"
priority() { curl -s -X POST "$api/rest/v1/rpc/set_event_priority" -H "apikey: $key" -H "Authorization: Bearer $1" -H 'Content-Type: application/json' -d "{\"target_event_id\":\"e0000000-0000-4000-8000-000000000002\",\"new_priority\":$2}"; }
important=$(priority "$token" '"high"')
found=$(curl -s -X POST "$api/rest/v1/rpc/filter_events" -H "apikey: $key" -H "Authorization: Bearer $token" -H 'Content-Type: application/json' -d '{"importance":"high"}' | grep -c 'e0000000-0000-4000-8000-000000000002' || true)
unknown=$(priority "$token" '"huge"' | grep -c '23514' || true)
strange=$(priority "$key" '"high"' | grep -c '42501' || true)
priority "$token" null >/dev/null
echo "events with a new priority: $important, found by it: $found, an unknown one is refused: $unknown, a visitor is refused: $strange"
template() { curl -s -o /dev/null -w '%{http_code}' -X POST "$api/rest/v1/event_templates" -H "apikey: $key" -H "Authorization: Bearer $1" -H 'Content-Type: application/json' -d '{"name":"Check","title":"Check"}'; }
kept=$(template "$token")
guest=$(template "$key")
curl -s -X DELETE "$api/rest/v1/event_templates?name=eq.Check" -H "apikey: $key" -H "Authorization: Bearer $token" >/dev/null
echo "a person keeps a template: $kept, a visitor: $guest"
decide() { curl -s -X POST "$api/rest/v1/rpc/keep_both_events" -H "apikey: $key" -H "Authorization: Bearer $1" -H 'Content-Type: application/json' -d "{\"first_event_id\":\"e0000000-0000-4000-8000-000000000002\",\"second_event_id\":\"e0000000-0000-4000-8000-000000000003\",\"keep\":$2}"; }
decided=$(decide "$token" true)
decide "$token" false >/dev/null
stranger=$(decide "$key" true | grep -c '42501' || true)
echo "a person keeps both events: $decided, a visitor is refused: $stranger"
rules=$(docker compose exec -T db psql -U postgres -v ON_ERROR_STOP=1 -qAt < docker/db/conflicts.test.sql)
echo "$rules" | tail -1
echo "live notifications answer $live, functions answer $functions, connected browsers answer $browsers"
echo "the example person sees $events events, a visitor sees $strangers"
[ "$events" -ge 10 ] && [ "$strangers" -eq 0 ] && [ "$live" -lt 500 ] && [ "$functions" -lt 500 ] &&
  [ "$sent" -eq 201 ] && [ "$empty" -eq 400 ] && [ "$forged" -eq 401 ] && [ "$read" -eq 401 ] && [ "$flood" -eq 400 ] && [ "$browsers" -eq 200 ] &&
  [ "$important" = 1 ] && [ "$found" -eq 1 ] && [ "$unknown" -eq 1 ] && [ "$strange" -eq 1 ] && [ "$kept" -eq 201 ] && [ "$guest" -eq 401 ] &&
  [ "$decided" = true ] && [ "$stranger" -eq 1 ]
