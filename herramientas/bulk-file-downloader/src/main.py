"""Apify entry point: read input, run the downloads, store files and one result row per address."""
from __future__ import annotations

import asyncio, os, tempfile, zipfile
from pathlib import Path

from apify import Actor

from .core import Downloader, FileError, Options, build_name, dig, is_url, zip_parts

ZIP_PART = 100 * 1024 * 1024


def options(i: dict) -> Options:
    return Options(allowed=set(i.get("fileTypes") or []), allow_html=bool(i.get("allowWebPages")), max_bytes=int(i.get("maxFileSizeMb") or 50) * 1048576, retries=int(i.get("maxRetries", 3)),
                   image_format=i.get("imageFormat") or "original", max_width=int(i.get("maxWidth") or 0), max_height=int(i.get("maxHeight") or 0), quality=int(i.get("imageQuality") or 82),
                   referer=i.get("referer") or "", allow_private=os.environ.get("ALLOW_PRIVATE_HOSTS") == "1")


async def collect(i: dict) -> tuple[list[tuple[str, dict]], int]:
    """Addresses in order, each once, with the dataset row they came from. Second value: rows with no usable address."""
    pairs, bad = [(u, {}) for u in i.get("urls") or [] if isinstance(u, str) and u.strip()], 0
    if i.get("datasetId"):
        path = i.get("urlField") or "url"
        ds = await Actor.apify_client.dataset(i["datasetId"]).get() if Actor.is_at_home() else True
        if not ds:
            raise FileError("The dataset was not found. Pick it from the list or check its ID.")
        source = await Actor.open_dataset(id=i["datasetId"]) if Actor.is_at_home() else await Actor.open_dataset(name=i["datasetId"])
        async for row in source.iterate_items():
            found = [u for u in dig(row, path) if is_url(u)]
            bad += not found
            pairs += [(u, row) for u in found]
    seen, out = set(), []
    for u, row in pairs:
        u = u.strip()
        if u not in seen:
            seen.add(u)
            out.append((u, row))
    limit = int(i.get("maxFiles") or 0)
    return (out[:limit] if limit else out), bad


async def main() -> None:
    async with Actor:
        i = await Actor.get_input() or {}
        opt = options(i)
        try:
            jobs, bad = await collect(i)
        except FileError as e:
            await Actor.fail(status_message=str(e))
            return
        if not jobs:
            field = i.get("urlField") or "url"
            await Actor.fail(status_message=f"No addresses found in the dataset field '{field}'." if i.get("datasetId") else "Add at least one file address, or pick a dataset.")
            return

        store, dataset = await Actor.open_key_value_store(), await Actor.open_dataset()
        used: set[str] = set()
        by_hash: dict[str, str] = {}
        rows: dict[int, dict] = {}
        # After a server migration the run starts again: keep what is already stored.
        async for row in dataset.iterate_items():
            rows[row["index"]] = row
            if row["status"] == "saved":
                used.add(row["fileName"].lower())
                by_hash[row["sha256"]] = row["fileName"]
        if rows:
            Actor.log.info(f"Continuing: {len(rows)} addresses were already done.")

        paid = Actor.get_charging_manager().get_pricing_info().is_pay_per_event
        stop, lock, concurrency = asyncio.Event(), asyncio.Lock(), int(i.get("maxConcurrency") or 10)
        # Files are held in memory while they are checked, so large limits need fewer at a time.
        memory = int(os.environ.get("ACTOR_MEMORY_MBYTES") or 1024)
        concurrency = max(1, min(concurrency, memory * 1048576 // 2 // opt.max_bytes))
        dl = Downloader(opt, concurrency)
        template, dedupe = i.get("fileNameTemplate") or "{name}", i.get("skipDuplicates", True)
        queue: asyncio.Queue = asyncio.Queue()
        for n, (url, row) in enumerate(jobs, 1):
            if n not in rows:
                queue.put_nowait((n, url, row))

        async def one(n: int, url: str, row: dict) -> None:
            res = {"index": n, "url": url, "status": "failed", "error": None, "note": None, "fileName": None, "fileUrl": None, "contentType": None, "bytes": None, "originalBytes": None, "width": None, "height": None, "sha256": None, "duplicateOf": None}
            events = {}
            try:
                f = await dl.fetch(url)
                res |= {"contentType": f.content_type, "bytes": len(f.data), "originalBytes": f.original_bytes, "width": f.width, "height": f.height, "sha256": f.sha256, "note": f.note or None}
                async with lock:
                    twin = by_hash.get(f.sha256) if dedupe else None
                    if not twin:
                        name = build_name(template, index=n, stem=f.original_name, url=url, sha=f.sha256, row=row, extension=f.extension, used=used)
                        by_hash.setdefault(f.sha256, name)
                if twin:
                    res |= {"status": "duplicate", "duplicateOf": twin, "fileUrl": await store.get_public_url(twin)}
                else:
                    try:
                        await store.set_value(name, f.data, content_type=f.content_type)
                    except Exception:
                        by_hash.pop(f.sha256, None)
                        raise
                    res |= {"status": "saved", "fileName": name, "fileUrl": await store.get_public_url(name)}
                    events = {"file-downloaded": 1} | ({"image-converted": 1} if f.converted else {})
            except FileError as e:
                res["error"] = str(e)
            except Exception as e:  # one bad file must not stop the other thousands
                Actor.log.exception(f"Unexpected problem with {url}")
                res["error"] = f"Unexpected problem: {type(e).__name__}."
            await dataset.push_data(res)
            rows[n] = res
            if paid:
                for event, count in events.items():
                    if (await Actor.charge(event, count=count)).event_charge_limit_reached:
                        stop.set()

        async def worker() -> None:
            while not stop.is_set():
                try:
                    job = queue.get_nowait()
                except asyncio.QueueEmpty:
                    return
                await one(*job)

        async def progress() -> None:
            while True:
                await asyncio.sleep(10)
                await Actor.set_status_message(f"{len(rows)} of {len(jobs)} addresses done")

        ticker = asyncio.create_task(progress())
        try:
            await asyncio.gather(*(worker() for _ in range(concurrency)))
        finally:
            ticker.cancel()
            await dl.close()

        saved = [rows[k] for k in sorted(rows) if rows[k]["status"] == "saved"]
        zips = []
        if i.get("createZip") and saved:
            parts = zip_parts([(r["fileName"], r["bytes"]) for r in saved], ZIP_PART)
            for k, names in enumerate(parts, 1):
                with tempfile.TemporaryDirectory() as tmp:
                    path = Path(tmp) / "z.zip"
                    with zipfile.ZipFile(path, "w", zipfile.ZIP_STORED) as z:
                        for name in names:
                            data = await store.get_value(name)
                            z.writestr(name, data if isinstance(data, bytes) else str(data).encode())
                    key = "files.zip" if len(parts) == 1 else f"files-{k:03d}.zip"
                    await store.set_value(key, path.read_bytes(), content_type="application/zip")
                    zips.append(await store.get_public_url(key))

        count = lambda s: sum(r["status"] == s for r in rows.values())
        summary = {"addresses": len(jobs), "saved": count("saved"), "duplicates": count("duplicate"), "failed": count("failed"), "notStarted": len(jobs) - len(rows), "rowsWithoutAddress": bad,
                   "bytesSaved": sum(r["bytes"] for r in saved), "bytesBeforeConversion": sum(r["originalBytes"] for r in saved), "zipUrls": zips}
        await store.set_value("OUTPUT", summary)
        text = f"{summary['saved']} files saved" + (f", {summary['duplicates']} duplicates" if summary["duplicates"] else "") + (f", {summary['failed']} failed (see the error column)" if summary["failed"] else "")
        if stop.is_set() and summary["notStarted"]:
            text += f". Stopped at your spending limit with {summary['notStarted']} not started"
        await Actor.set_status_message(text, is_terminal=True)
        Actor.log.info(text)
