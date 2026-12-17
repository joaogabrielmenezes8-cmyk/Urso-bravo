#!/usr/bin/env bash
# Local integration: throwaway Postgres + all six pending migrations + synthetic data,
# then the Vitest integration suite resolves reader/question/tutor queries against it.
# Never connects to a real project; the AI provider is stubbed in the test.
set -euo pipefail
R="$(cd "$(dirname "$0")/.." && pwd)"; ROOT="$(cd "$R/.." && pwd)"
[ -z "${PG_BIN:-}" ] || export PATH="$PG_BIN:$PATH"
D=$(mktemp -d); PORT=55442
if [ "$(id -u)" = 0 ]; then RUN="setpriv --reuid=1000 --regid=1000 --clear-groups --"; chown 1000:1000 "$D"; else RUN=""; fi
$RUN initdb -D "$D/data" -A trust -U postgres >/dev/null
$RUN pg_ctl -D "$D/data" -o "-p $PORT -k $D -c listen_addresses=''" -l "$D/log" start -w >/dev/null
trap '$RUN pg_ctl -D "$D/data" stop -m immediate >/dev/null' EXIT
P="psql -X -q -v ON_ERROR_STOP=1 -h $D -p $PORT -U postgres -d postgres"
for f in tests/notice_legal_snapshots_fixture.sql tests/question_notice_legal_context_fixture.sql tests/practice_notice_legal_context_fixture.sql \
  pending/20261117130000_notice_legal_snapshots.sql pending/20261117140000_question_notice_legal_context.sql pending/20261119150000_list_reader_notices.sql \
  pending/20261120150000_practice_notice_legal_context.sql; do
  $P -f "$R/$f" >/dev/null
done
# Minimal auth.users contract for version-owned records in this disposable database.
$P -c 'create table auth.users (id uuid primary key)' >/dev/null
for f in pending/20261122030000_legal_version_annotations.sql pending/20261210064000_legal_version_progress.sql; do
  $P -f "$R/$f" >/dev/null
done
# Run existing transactional regressions before loading persistent synthetic data.
# Each suite rolls back its own fixtures; ON_ERROR_STOP makes assertions fatal.
if [ "${SQL_ONLY:-0}" = 1 ]; then
  for suite in notice_legal_snapshots question_notice_legal_context; do
    $P -f "$R/tests/$suite.sql"
    echo "PASS: $suite"
  done
fi
# Synthetic data: the inserts of the question-context suite, committed this time.
sed -n '3,/^do \$\$/p' "$R/tests/question_notice_legal_context.sql" | sed '$d' | $P >/dev/null
$P -f "$R/tests/practice_notice_legal_context_data.sql" >/dev/null
if [ "${SQL_ONLY:-0}" = 1 ]; then
  echo "PASS: six migrations, snapshot/question regressions and synthetic integration data"
  exit 0
fi
cd "$ROOT"
NOTICE_IT_PGHOST="$D" NOTICE_IT_PGPORT="$PORT" bunx vitest run src/test/notice-legal.integration.test.tsx ${IT_ARGS:-}
