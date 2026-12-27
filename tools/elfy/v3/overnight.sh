#!/bin/sh
# Elfy v3 night, end to end. From elfy-release:  sh tools/elfy/v3/overnight.sh [run-name]
# Training resumes after a crash (up to 5 tries). Each later step is skipped if its output already exists.
RUN=${1:-night}
PY=../story-model/.venv/Scripts/python.exe
R=../elfy-runs/v3/$RUN
E=../elfy-runs/v3/eval
mkdir -p $R $E
log() { echo "$(date +%H:%M) $*" | tee -a $R/pipeline.log; }
log "start $RUN"
for try in 1 2 3 4 5; do
  [ -f $R/final.pt ] && break
  log "training, try $try"
  $PY tools/elfy/v3/overnight_train.py --run $RUN $V3_ARGS >> $R/train.out 2>&1
done
[ -f $R/final.pt ] || { log "training did not finish"; exit 1; }
for w in pre final; do
  [ -f $E/v3-$RUN-$w-skills.json ] || $PY tools/elfy/v3/skills_eval.py v3-$RUN-$w $R/$w.pt >> $R/pipeline.log 2>&1
done
[ -f $R/final.bin ] || $PY tools/elfy/v3/export_v3.py $R/final.pt >> $R/pipeline.log 2>&1
log "browser-engine evaluation"
[ -f ../elfy-runs/v2/eval/v3-$RUN-elfy1.json ] || SETS=elfy1 node tools/elfy/v2/engine_eval.mjs v3-$RUN-elfy1 $R/final.bin >> $R/pipeline.log 2>&1
[ -f ../elfy-runs/v2/eval/v3-$RUN.json ] || SETS=${V3_SETS:-wiki,elfy,anchor} node tools/elfy/v2/engine_eval.mjs v3-$RUN $R/final.bin >> $R/pipeline.log 2>&1
$PY tools/elfy/v3/report_v3.py $RUN >> $R/pipeline.log 2>&1
log "done; read $R/MORNING.md"
