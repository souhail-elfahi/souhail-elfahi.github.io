#!/bin/sh
# sh tools/elfy/v3/overnight.sh [run-name]   V3_ARGS="--read .03 --chat .03"
set -eu
set -f
RUN=${1:-night}
case "$RUN" in
  [!A-Za-z0-9]*|*[!A-Za-z0-9_-]*|[Ee][Vv][Aa][Ll]) echo "Invalid run name" >&2; exit 2 ;;
esac
HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cd "${ELFY_SITE:-$HERE/../../..}"
export ELFY_SITE="$PWD"
# Git Bash passes Windows paths to native child processes via cygpath.
if command -v cygpath >/dev/null 2>&1; then ELFY_SITE=$(cygpath -am "$PWD"); fi
export PYTHONUTF8=1
PY=../story-model/.venv/Scripts/python.exe
case "${V3_TRAIN:-overnight_train.py}" in overnight_train.py|round2_train.py) TRAIN=${V3_TRAIN:-overnight_train.py} ;; *) echo "Unexpected trainer" >&2; exit 2 ;; esac
R=../elfy-runs/v3/$RUN
E=../elfy-runs/v2/eval
[ -x "$PY" ] && [ -f tools/elfy/v2/engine_eval.mjs ] || { echo "Expected elfy-release and sibling story-model" >&2; exit 2; }
# Whitespace-delimited numeric options only. Never let V3_ARGS change the run.
set -- ${V3_ARGS:-}
while [ "$#" -gt 0 ]; do
  case "$1" in --read|--chat|--lr) ;; *) echo "Unexpected option $1" >&2; exit 2 ;; esac
  [ "$#" -ge 2 ] || exit 2
  shift 2
done
mkdir -p "$R" "$E"
log() { echo "$(date +%H:%M) $*" | tee -a "$R/pipeline.log"; }
stage=training
failed() {
  code=$?
  if [ "$code" -ne 0 ]; then
    log "FAILED during $stage (exit $code)"
    printf '# Incomplete run %s\n\nFailed during %s. See pipeline.log and train.out.\n' "$RUN" "$stage" > "$R/MORNING.md"
  fi
}
trap failed EXIT
log "start $RUN"
for attempt in 1 2 3 4 5; do
  log "training, try $attempt"
  if "$PY" "$HERE/$TRAIN" --run "$RUN" ${V3_ARGS:-} >> "$R/train.out" 2>&1; then
    break
  fi
  [ "$attempt" -lt 5 ] || exit 1
  sleep 60
done
for w in pre final; do
  stage="$w skills"
  "$PY" "$HERE/skills_eval.py" "v3-$RUN-$w" "$R/$w.pt" >> "$R/pipeline.log" 2>&1
done
stage=export
"$PY" "$HERE/export_v3.py" "$R/final.pt" >> "$R/pipeline.log" 2>&1
engine() {
  stage="browser evaluation $1"
  log "$stage"
  if [ ! -f "$E/$1.json" ]; then
    SETS="$2" node tools/elfy/v2/engine_eval.mjs "$1" "$R/final.bin" >> "$R/pipeline.log" 2>&1
  fi
}
engine "v3-$RUN-elfy1" elfy1
export V3_SETS=${V3_SETS:-wiki,elfy,anchor}
engine "v3-$RUN" "$V3_SETS"
stage=report
"$PY" "$HERE/report_v3.py" "$RUN" >> "$R/pipeline.log" 2>&1
log "done; read $R/MORNING.md"
