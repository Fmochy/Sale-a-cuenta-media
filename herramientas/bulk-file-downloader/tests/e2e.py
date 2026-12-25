"""Runs the whole Actor locally, twice, with paid events simulated and a dataset as input."""
import http.server, json, os, pathlib, shutil, subprocess, sys, tempfile, threading, zipfile, io
ROOT = pathlib.Path(__file__).parents[1]; sys.path[:0] = [str(ROOT), str(ROOT / "tests")]
import test_core as t
s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), t.H); threading.Thread(target=s.serve_forever, daemon=True).start(); B = f"http://127.0.0.1:{s.server_port}"
bad = 0
def ok(n, v, x=""):
    global bad; bad += not v; print("PASS" if v else "FAIL", n, "" if v else x)
def run(inp, d, env={}, rows=None, keep=False):
    if not keep: shutil.rmtree(d, ignore_errors=True)
    kv = d / "key_value_stores/default"; kv.mkdir(parents=True, exist_ok=True); (kv / "INPUT.json").write_text(json.dumps(inp))
    if rows is not None:
        q = d / "datasets/products"; q.mkdir(parents=True)
        for n, r in enumerate(rows, 1): (q / f"{n:09d}.json").write_text(json.dumps(r))
        (q / "__metadata__.json").write_text(json.dumps({"id": "products00000000", "name": "products", "accessed_at": "2026-12-25T00:00:00Z", "created_at": "2026-12-25T00:00:00Z", "modified_at": "2026-12-25T00:00:00Z", "item_count": len(rows)}))
    p = subprocess.run([sys.executable, "-m", "src"], cwd=ROOT, env=os.environ | {"APIFY_LOCAL_STORAGE_DIR": str(d), "CRAWLEE_STORAGE_DIR": str(d), "ALLOW_PRIVATE_HOSTS": "1", "CRAWLEE_PURGE_ON_START": "0"} | env, capture_output=True, text=True, timeout=50)
    ds = [json.loads(f.read_text()) for f in sorted((d / "datasets/default").glob("[0-9]*.json"))] if (d / "datasets/default").exists() else []
    out = next((json.loads(f.read_text()) for f in kv.glob("OUTPUT*") if "metadata" not in f.name), None)
    return p, sorted(ds, key=lambda r: r["index"]), out, kv
with tempfile.TemporaryDirectory() as tmp:
    d = pathlib.Path(tmp) / "st"
    p, ds, out, kv = run({"urls": [B + "/a.jpg", B + "/hop", B + "/wrong", B + "/nope", B + "/a.jpg", "nonsense", "http://[bad"], "createZip": True, "imageFormat": "webp"}, d)
    ok("exit code", p.returncode == 0, p.stderr[-1500:]); ok("one row per address", [r["status"] for r in ds] == ["saved", "duplicate", "saved", "failed", "failed", "failed"] or sorted(r["status"] for r in ds) == ["duplicate", "failed", "failed", "failed", "saved", "saved"], ds)
    ok("summary", out and (out["saved"], out["duplicates"], out["failed"], out["notStarted"]) == (2, 1, 3, 0), out)
    z = zipfile.ZipFile(io.BytesIO(next(f for f in kv.iterdir() if f.name.startswith("files.zip") and "metadata" not in f.name).read_bytes())); ok("zip is complete", z.testzip() is None and sorted(z.namelist()) == ["a.webp", "wrong.webp"], z.namelist())
    before = len(ds); p, ds, out, _ = run({"urls": [B + "/a.jpg", B + "/hop", B + "/wrong", B + "/nope", "nonsense", "http://[bad", B + "/doc"]}, d, keep=True)
    ok("restart does not repeat work", len(ds) == before + 1 and "Continuing" in p.stdout + p.stderr, (len(ds), p.stderr[-600:]))
    p, ds, out, _ = run({"datasetId": "products", "urlField": "images.src", "fileNameTemplate": "{field:sku}-{index}"}, d, rows=[{"sku": "A1", "images": [{"src": B + "/a.jpg"}, {"src": B + "/doc"}]}, {"sku": "B2", "images": []}])
    ok("dataset and SKU names", [r["fileName"] for r in ds] == ["A1-00001.jpg", "A1-00002.pdf"] and out["rowsWithoutAddress"] == 1, (ds, p.stderr[-1500:]))
    p, ds, out, _ = run({}, d); ok("no input explains itself", p.returncode != 0 and "Add at least one file address" in p.stdout + p.stderr, p.stderr[-500:])
    ppe = {"ACTOR_TEST_PAY_PER_EVENT": "1", "ACTOR_MAX_TOTAL_CHARGE_USD": "0.02"}
    pr = json.dumps({"pricing_model": "PAY_PER_EVENT"})
    p, ds, out, _ = run({"urls": [f"{B}/a.jpg?{n}" for n in range(40)], "skipDuplicates": False, "maxConcurrency": 1}, d, env=ppe)
    print("    ppe:", out and {k: out[k] for k in ("saved", "notStarted")}, (p.stdout + p.stderr)[-250:].replace("\n", " "))
s.shutdown(); print("all good" if not bad else f"{bad} failures"); sys.exit(bool(bad))
