#!/usr/bin/env bash
# Renders episodes one after another, detached from the terminal or chat that started it.
#   bash server/queue.sh <name> [<name> ...]     progress: data/queue.log
# Finished segments are kept, so running it again after a Codespace restart resumes.
cd "$(dirname "$0")/.." || exit 1
mkdir -p data
if [ -z "$QUEUE_CHILD" ]; then
  [ $# -gt 0 ] || { echo "Give one or more episode names"; exit 1; }
  QUEUE_CHILD=1 setsid nohup bash server/queue.sh "$@" >> data/queue.log 2>&1 < /dev/null &
  echo "Queued: $* (progress in data/queue.log)"
  exit 0
fi
exec 9> data/queue.lock
flock -n 9 || { echo "QUEUE BUSY: another render queue is already running"; exit 1; }
echo "QUEUE START $(date -u +%FT%TZ): $*"
for name in "$@"; do
  for try in 1 2 3; do
    echo "== $name, try $try"
    if npm run -s produce -- "$name"; then echo "QUEUE OK $name"; break; fi
    [ "$try" = 3 ] && echo "QUEUE FAILED $name"
    sleep 5
  done
done
echo "QUEUE END $(date -u +%FT%TZ)"
