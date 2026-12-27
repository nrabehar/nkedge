#!/bin/sh
set -u
umask 077
. "$(dirname "$0")/lib.sh"

POLL_SECONDS="${BACKUP_POLL_SECONDS:-20}"
RETRY_HOURS=1
ERRORS=/tmp/backup-errors

beat() {
	sql <<-'QUERY' >/dev/null 2>&1
		INSERT INTO operations.services (name, started_at, seen_at)
		VALUES ('backup', now(), now())
		ON CONFLICT (name) DO UPDATE SET seen_at = now();
	QUERY
}

forget_interrupted() {
	sql <<-'QUERY' >/dev/null
		UPDATE operations.backups
		SET state = 'failed', problem = 'interrupted', finished_at = now()
		WHERE state = 'running';
	QUERY
}

plan() {
	[ "$(setting backupsEnabled true)" = true ] || return 0
	sql -v hours="$(setting backupEveryHours 24)" -v retry="$RETRY_HOURS" \
		-v history="$(setting backupMarketHistory true)" <<-'QUERY' >/dev/null
		INSERT INTO operations.backups (origin, with_market_history)
		SELECT 'schedule', :'history'::boolean
		WHERE NOT EXISTS (
			SELECT 1 FROM operations.backups
			WHERE state IN ('requested', 'running')
				OR (state = 'done' AND started_at > now() - make_interval(hours => :'hours'::int))
				OR (state = 'failed' AND finished_at > now() - make_interval(hours => :'retry'::int))
		);
	QUERY
}

claim() {
	sql <<-'QUERY'
		UPDATE operations.backups SET state = 'running', started_at = now()
		WHERE id = (SELECT id FROM operations.backups WHERE state = 'requested' ORDER BY id LIMIT 1)
		RETURNING id || ' ' || with_market_history;
	QUERY
}

fail() {
	log "backup $1 failed: $2 $(tail -n 1 "$ERRORS" 2>/dev/null)"
	sql -v id="$1" -v problem="$2" <<-'QUERY' >/dev/null
		UPDATE operations.backups
		SET state = 'failed', problem = :'problem', finished_at = now()
		WHERE id = :'id'::int;
	QUERY
}

has_room() {
	needed=$(sql <<-'QUERY'
		SELECT COALESCE((SELECT bytes FROM operations.backups WHERE state = 'done' ORDER BY id DESC LIMIT 1),
			pg_database_size(current_database()) / 3) / 1024;
	QUERY
	)
	free=$(df -Pk "$FOLDER" | awk 'NR == 2 { print $4 }')
	[ "$free" -gt $((needed + needed / 5)) ]
}

prune() {
	ls -1 "$FOLDER"/nkedge-*.dump 2>/dev/null | sort -r | tail -n "+$(($1 + 1))" | while read -r old; do
		rm -f "$old"
		sql -v file="$(basename "$old")" <<-'QUERY' >/dev/null
			UPDATE operations.backups SET file = NULL WHERE file = :'file';
		QUERY
		log "removed $(basename "$old")"
	done
	sql <<-'QUERY' >/dev/null
		DELETE FROM operations.backups
		WHERE file IS NULL AND requested_at < now() - interval '90 days';
	QUERY
}

back_up() {
	id=$1
	history=$2
	name="nkedge-$(date -u +%Y%m%dT%H%M%SZ).dump"
	part="$FOLDER/.$name.part"
	: >"$ERRORS"
	rm -f "$FOLDER"/.nkedge-*.part
	has_room || { fail "$id" disk_full; return; }
	set -- --format=custom --compress=zstd:6 --file="$part"
	[ "$history" = true ] || set -- "$@" --exclude-table-data=market.candles
	pg_dump "$@" 2>"$ERRORS" || { rm -f "$part"; fail "$id" dump_failed; return; }
	verify "$part" 2>"$ERRORS" || { rm -f "$part"; fail "$id" unreadable; return; }
	mv "$part" "$FOLDER/$name" || { fail "$id" not_stored; return; }
	sql -v id="$id" -v file="$name" -v bytes="$(stat -c %s "$FOLDER/$name")" <<-'QUERY' >/dev/null
		UPDATE operations.backups
		SET state = 'done', file = :'file', bytes = :'bytes'::bigint, problem = NULL, finished_at = now()
		WHERE id = :'id'::int;
	QUERY
	log "backup $id done: $name"
	prune "$(setting backupsKept 7)"
}

stop() {
	kill "$beats" 2>/dev/null
	exit 0
}

until sql -c "SELECT to_regclass('operations.backups') IS NOT NULL" 2>/dev/null | grep -q t; do
	log 'waiting for the database'
	sleep 5
done

forget_interrupted
sql -c "DELETE FROM operations.services WHERE name = 'backup'" >/dev/null
(while :; do
	beat
	sleep 20
done) &
beats=$!
trap stop TERM INT

while :; do
	plan
	task=$(claim)
	[ -z "$task" ] || back_up $task
	sleep "$POLL_SECONDS" &
	wait $!
done
