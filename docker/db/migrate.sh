#!/bin/sh
set -e
run() { psql -v ON_ERROR_STOP=1 -q "$@"; }

run <<'SQL'
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
create extension if not exists supabase_vault with schema vault cascade;
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'project_url') then
    perform vault.create_secret('http://gateway:8000', 'project_url');
  end if;
end $$;
SQL

for file in /migrations/*.sql; do
  name=$(basename "$file" .sql)
  version=${name%%_*}
  [ "$(psql -Atc "select 1 from supabase_migrations.schema_migrations where version = '$version'")" = 1 ] && continue
  echo "migration $name"
  run -f "$file"
  run -c "insert into supabase_migrations.schema_migrations (version, name) values ('$version', '${name#*_}')"
done

run -c "notify pgrst, 'reload schema'"

if [ "$(psql -Atc "select vault.decrypted_secrets.decrypted_secret from vault.decrypted_secrets where name = 'project_url'")" != http://gateway:8000 ]; then
  echo 'The local database points to another project. Stopping.' >&2
  exit 1
fi

run -f /seed.sql
echo 'database is ready'
