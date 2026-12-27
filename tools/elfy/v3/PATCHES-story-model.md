# Changes for story-model on Windows

These diffs are for the untracked originals. They have not been applied.
Use a single fetch writer and finish fetching before preparing Python.
Rebuild SmolTalk before the real run. Its rewrite and summarization instructions
are in the leading system message, which the current formatter discards.
Fold it into the first user turn to preserve the END, USER, question, BOT sequence.
Reprepare other sources for the wider short-question filter. Existing replay
bins need the training-time exclusion as well. Never rebuild a live run's data.

Preparation currently truncates both live files before parsing and races on a stale
manifest across independent builders. Stage both files, lock only publication,
invalidate the entry first, and publish counts last. A failed publish requires a
rebuild of that source. The fetcher currently counts duplicates, can overshoot,
accepts unverified bytes, cannot resume a torn record and reports success after
exhausting candidates. The digest check uses the Software Heritage content ID,
not a Git object ID. Existing downloaded records are not retroactively verified.

## Provenance

Keep fetch_v3.json and code.jsonl privately with the run. The Python-Edu parquet
has blob_id, repo_name, path, length_bytes, score and int_score but no licence
field. The local fetch manifest records revisions and checksums, not permissions.
Do not infer a licence for individual repositories from the corpus metadata.
Review upstream terms and attribution, including French Wikipedia and the
mixed French instruction sources, before distributing data or weights.

```diff
--- a/prep_v3.py
+++ b/prep_v3.py
@@ -39,7 +39,7 @@
         w = WORD.findall(s.lower())
         if len(w) >= 8:
             GRAMS.update(hash(tuple(w[i:i + 8])) for i in range(len(w) - 7))
-        elif len(w) >= 5:
+        elif len(w) >= 4:
             SHORT.add(" ".join(w))
 print(f"decontamination: {len(GRAMS):,} 8-grams, {len(SHORT)} short questions", flush=True)
 
@@ -48,9 +48,9 @@
     w = WORD.findall(text.lower())
     if any(hash(tuple(w[i:i + 8])) in GRAMS for i in range(len(w) - 7)):
         return False
-    if chat and SHORT:
-        joined = " ".join(w)
-        if any(q in joined for q in SHORT):
+    if SHORT:
+        joined = " " + " ".join(w) + " "
+        if any(" " + q + " " in joined for q in SHORT):
             return False
     return True
 
@@ -87,8 +87,22 @@
 
 
 def chat(messages, role="role", content="content", limit=2400):
-    out = "".join((USER if m[role] == "user" else BOT) + m[content].strip() for m in messages if m[role] in ("user", "assistant"))
-    return out if out.startswith(USER) and BOT in out and len(out) < limit else None
+    # Inference has no system role. Preserve instructions in the first user turn.
+    prefix = ""
+    if messages and messages[0][role] == "system":
+        prefix = messages[0][content].strip() + "\n\n"
+        messages = messages[1:]
+    if not messages or len(messages) % 2:
+        return None
+    parts = []
+    for i, m in enumerate(messages):
+        text = (prefix if i == 0 else "") + m[content].strip()
+        if (m[role] != ("user" if i % 2 == 0 else "assistant") or not text.strip()
+                or any(tag in text for tag in (END, USER, BOT))):
+            return None
+        parts.append((USER if i % 2 == 0 else BOT) + text)
+    out = "".join(parts)
+    return out if len(out) < limit else None
 
 
 def smoltalk():
@@ -132,12 +146,51 @@
     "gsm8k": (gsm8k, 10e6, True), "reading": (reading, 40e6, True)}
 
 OUT.mkdir(parents=True, exist_ok=True)
-manifest = json.loads((OUT / "manifest.json").read_text()) if (OUT / "manifest.json").exists() else {}
+import os, tempfile, hashlib
+from contextlib import contextmanager
+
+@contextmanager
+def manifest_lock():
+    # Windows releases the byte-range lock even on abrupt process termination.
+    import msvcrt
+    with (OUT / "manifest.lock").open("a+b") as lock:
+        lock.seek(0)
+        msvcrt.locking(lock.fileno(), msvcrt.LK_LOCK, 1)
+        try:
+            yield
+        finally:
+            lock.seek(0)
+            msvcrt.locking(lock.fileno(), msvcrt.LK_UNLCK, 1)
+
+
+def publish(name, files, counts, docs, dropped):
+    if min(counts) <= 512:
+        raise ValueError(f"{name} incomplete, previous files retained")
+    with manifest_lock():
+        dest = OUT / "manifest.json"
+        manifest = json.loads(dest.read_bytes()) if dest.exists() else {}
+        def commit():
+            tmp = dest.with_suffix(".tmp")
+            tmp.write_text(json.dumps(manifest, indent=1), encoding="utf8")
+            os.replace(tmp, dest)
+        # Invalidate first. Even equal-sized files cannot pass a partial publish.
+        manifest.pop(name, None)
+        commit()
+        hashes = []
+        for f, suffix in zip(files, ("", "_valid")):
+            with open(f.name, "rb") as src:
+                hashes.append(hashlib.file_digest(src, "sha256").hexdigest())
+            os.replace(f.name, OUT / f"{name}{suffix}.bin")
+        manifest[name] = dict(docs=docs, dropped_contaminated=dropped,
+                              train_tokens=counts[0], valid_tokens=counts[1],
+                              sha256=hashes, chat_format=2)
+        commit()
+
 only = sys.argv[1:] or list(SOURCES)
 t0 = time.time()
 for name in only:
     make, cap, is_chat = SOURCES[name]
-    files = [open(OUT / f"{name}.bin", "wb"), open(OUT / f"{name}_valid.bin", "wb")]
+    files = [tempfile.NamedTemporaryFile(dir=OUT, prefix=name, delete=False) for _ in range(2)]
     counts, docs, dropped, chunk, held = [0, 0], 0, 0, [], []
 
     def flush(texts, which):
@@ -161,6 +214,5 @@
     flush(chunk, 0); flush(held, 1)
     for f in files:
         f.close()
-    manifest[name] = dict(docs=docs, dropped_contaminated=dropped, train_tokens=counts[0], valid_tokens=counts[1])
-    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=1))
+    publish(name, files, counts, docs, dropped)
     print(f"{name}: {docs:,} docs, {counts[0] / 1e6:,.1f} M tokens, dropped {dropped} for overlap with tests, {(time.time() - t0) / 60:.1f} min", flush=True)
--- a/fetch_python.py
+++ b/fetch_python.py
@@ -1,6 +1,6 @@
 """Fetch Python-Edu file contents (SmolLM-Corpus python-edu lists only Software Heritage blob ids).
 Keeps int_score >= 4, 300..8000 bytes, mostly-ASCII text. Writes data/raw/python-edu/code.jsonl (resumable)."""
-import gzip, json, random, sys, urllib.request
+import gzip, hashlib, json, random, sys, urllib.request
 from concurrent.futures import ThreadPoolExecutor
 from pathlib import Path
 import pyarrow.parquet as pq
@@ -10,12 +10,28 @@
 t = pq.read_table(RAW / "python-edu/train-00000-of-00002.parquet").to_pylist()
 rows = [r for r in t if r["int_score"] >= 4 and 300 <= r["length_bytes"] <= 8000]
 random.Random(3).shuffle(rows)
-done = {json.loads(l)["blob_id"] for l in OUT.open(encoding="utf8")} if OUT.exists() else set()
+done = set()
+if OUT.exists():
+    with OUT.open("r+b") as existing:
+        while True:
+            pos = existing.tell()
+            line = existing.readline()
+            if not line:
+                break
+            if not line.endswith(b"\n"):
+                # Only a final, uncommitted record may be torn. Keep its bytes.
+                OUT.with_suffix(".partial").write_bytes(line)
+                existing.truncate(pos)
+                break
+            done.add(json.loads(line)["blob_id"])
 print(len(rows), "candidates;", len(done), "already fetched", flush=True)
 def get(r):
     try:
         raw = urllib.request.urlopen(f"https://softwareheritage.s3.amazonaws.com/content/{r['blob_id']}", timeout=30).read()
-        text = gzip.decompress(raw).decode("utf8")
+        contents = gzip.decompress(raw)
+        if len(contents) != r["length_bytes"] or hashlib.sha1(contents).hexdigest() != r["blob_id"]:
+            return None
+        text = contents.decode("utf8")
     except Exception:
         return None
     if sum(c.isascii() for c in text) < .98 * len(text):
@@ -25,11 +41,14 @@
     n = len(done)
     todo = (r for r in rows if r["blob_id"] not in done)
     while n < WANT:
-        batch = [r for _, r in zip(range(2000), todo)]
+        batch = [r for _, r in zip(range(min(2000, WANT - n)), todo)]
         if not batch:
             break
         for x in pool.map(get, batch):
-            if x:
+            if x and x["blob_id"] not in done:
+                done.add(x["blob_id"])
                 f.write(json.dumps(x) + "\n"); n += 1
         f.flush(); print(n, flush=True)
+if n < WANT:
+    raise SystemExit(f"fetched {n}/{WANT} unique blobs, rerun to retry failures")
 print("done", n, flush=True)
```
