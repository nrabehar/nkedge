#!/bin/sh
set -eu
. "$(dirname "$0")/lib.sh"

usage() {
	echo 'Usage: restore.sh list | test <file> | replace <file>'
	exit 2
}

admin() {
	psql $SQL_OPTIONS --dbname=postgres "$@"
}

fill() {
	admin -c "DROP DATABASE IF EXISTS \"$1\"" -c "CREATE DATABASE \"$1\""
	if ! pg_restore --exit-on-error --no-owner --jobs="${RESTORE_JOBS:-2}" --dbname="$1" "$2"; then
		admin -c "DROP DATABASE \"$1\""
		echo 'This backup cannot be restored. Nothing was changed.'
		exit 1
	fi
	psql $SQL_OPTIONS --dbname="$1" -c ANALYZE
}

count() {
	psql $SQL_OPTIONS --dbname="$1" -c "SELECT
		(SELECT count(*) FROM auth.users) || ' people, ' ||
		(SELECT count(*) FROM market.instruments) || ' instruments, ' ||
		(SELECT count(*) FROM market.candles) || ' candles'"
}

[ $# -ge 1 ] || usage
action=$1
if [ "$action" = list ]; then
	ls -lh "$FOLDER" | grep '\.dump$' || echo 'No backup yet.'
	exit 0
fi
[ $# -eq 2 ] || usage
file="$FOLDER/$(basename "$2")"
[ -f "$file" ] || { echo "No such backup: $file"; exit 1; }
fresh="${PGDATABASE}_restored"

case "$action" in
test)
	fill "$fresh" "$file"
	echo "Readable: $(count "$fresh")"
	admin -c "DROP DATABASE \"$fresh\""
	;;
replace)
	previous="${PGDATABASE}_before_$(date -u +%Y%m%d%H%M%S)"
	fill "$fresh" "$file"
	admin -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$PGDATABASE' AND pid <> pg_backend_pid()" >/dev/null
	admin -c "ALTER DATABASE \"$PGDATABASE\" RENAME TO \"$previous\"" -c "ALTER DATABASE \"$fresh\" RENAME TO \"$PGDATABASE\""
	echo "Restored: $(count "$PGDATABASE")"
	echo "The replaced database is kept as $previous. Remove it when all is well:"
	echo "  dropdb $previous"
	;;
*)
	usage
	;;
esac
