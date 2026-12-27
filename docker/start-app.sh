#!/bin/sh
set -e
pnpm install --frozen-lockfile --ignore-scripts
exec pnpm exec nuxt dev --host 0.0.0.0 --port 3000 --dotenv docker/app.env
