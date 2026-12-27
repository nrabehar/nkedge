SQL_OPTIONS="-XAtq -v ON_ERROR_STOP=1"
FOLDER="${BACKUP_FOLDER:-/backups}"

sql() {
	psql $SQL_OPTIONS "$@"
}

log() {
	printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*"
}

setting() {
	sql -v name="$1" -v fallback="$2" <<-'QUERY'
		SELECT COALESCE((SELECT "values" ->> :'name' FROM operations.settings WHERE id = 1), :'fallback');
	QUERY
}

verify() {
	pg_restore --file=/dev/null "$1"
}
