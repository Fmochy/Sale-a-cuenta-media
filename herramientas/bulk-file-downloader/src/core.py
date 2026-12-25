"""Download, check, convert and name files. No Apify dependency here, so it can be tested on its own."""
from __future__ import annotations

import asyncio, hashlib, io, ipaddress, mimetypes, os, re, socket
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

import httpx
from PIL import Image, ImageOps, UnidentifiedImageError

Image.MAX_IMAGE_PIXELS = 80_000_000
RETRY_STATUS = {408, 425, 429, 500, 502, 503, 504}
IMAGE_FORMATS = {"webp": ("WEBP", "image/webp", ".webp"), "jpeg": ("JPEG", "image/jpeg", ".jpg"), "png": ("PNG", "image/png", ".png"), "avif": ("AVIF", "image/avif", ".avif")}
EXT = {"image/jpeg": ".jpg", "image/png": ".png", "image/gif": ".gif", "image/webp": ".webp", "image/avif": ".avif", "image/svg+xml": ".svg", "application/pdf": ".pdf", "application/zip": ".zip",
       "video/mp4": ".mp4", "video/webm": ".webm", "video/quicktime": ".mov", "audio/mpeg": ".mp3", "audio/wav": ".wav", "audio/ogg": ".ogg", "text/html": ".html", "text/csv": ".csv", "application/json": ".json", "text/plain": ".txt"}


class FileError(Exception):
    """A problem with one file, worded for the person reading the results."""


@dataclass
class Options:
    allowed: set[str] = field(default_factory=set)  # image, video, audio, pdf, archive, other. Empty: everything
    allow_html: bool = False
    max_bytes: int = 50 * 1024 * 1024
    retries: int = 3
    timeout: float = 60
    image_format: str = "original"
    max_width: int = 0
    max_height: int = 0
    quality: int = 82
    referer: str = ""
    allow_private: bool = False


@dataclass
class Saved:
    data: bytes
    content_type: str
    extension: str
    original_name: str
    original_bytes: int
    final_url: str
    sha256: str
    width: int | None = None
    height: int | None = None
    converted: bool = False
    note: str = ""


def sniff(head: bytes, declared: str) -> str:
    """Real type from the first bytes. Servers often send the wrong Content-Type."""
    declared = declared.split(";")[0].strip().lower()
    for magic, kind in ((b"\xff\xd8\xff", "image/jpeg"), (b"\x89PNG\r\n\x1a\n", "image/png"), (b"GIF8", "image/gif"), (b"%PDF-", "application/pdf"), (b"\x1aE\xdf\xa3", "video/webm"), (b"ID3", "audio/mpeg"), (b"OggS", "audio/ogg")):
        if head.startswith(magic):
            return kind
    if head[:4] == b"RIFF":
        return {b"WEBP": "image/webp", b"WAVE": "audio/wav"}.get(head[8:12], declared or "application/octet-stream")
    if head[4:8] == b"ftyp":
        return {b"avif": "image/avif", b"avis": "image/avif", b"heic": "image/heic", b"qt  ": "video/quicktime", b"M4A ": "audio/mp4"}.get(head[8:12], "video/mp4")
    if head.startswith(b"PK\x03\x04"):  # docx, xlsx and epub are ZIP files too: trust the server when it says so
        return declared if declared and declared != "application/octet-stream" else "application/zip"
    text = head.lstrip(b"\xef\xbb\xbf \t\r\n").lower()
    if re.match(rb"(<!--.*?-->\s*)?(<!doctype html|<html|<head|<body)", text, re.S):
        return "text/html"
    if text.startswith((b"<svg", b"<?xml")) and b"<svg" in text:
        return "image/svg+xml"
    return declared or "application/octet-stream"


def group(kind: str) -> str:
    if kind == "application/pdf":
        return "pdf"
    if kind in ("application/zip", "application/gzip", "application/x-tar", "application/x-7z-compressed", "application/vnd.rar", "application/x-rar-compressed"):
        return "archive"
    top = kind.split("/")[0]
    return top if top in ("image", "video", "audio") else "other"


def clean(name: str, limit: int = 120) -> str:
    """Keep the characters that Apify storage keys and ZIP files both accept."""
    return re.sub(r"-{2,}", "-", re.sub(r"[^A-Za-z0-9_.()-]+", "-", name)).strip("-. ")[:limit].rstrip("-. ")


def name_from(url: str, disposition: str) -> str:
    m = re.search(r"filename\*=(?:UTF-8|utf-8)''([^;]+)", disposition) or re.search(r'filename="?([^";]+)"?', disposition)
    raw = unquote(m.group(1)) if m else unquote(urlsplit(url).path.rsplit("/", 1)[-1])
    stem, ext = os.path.splitext(raw)
    return clean(stem if re.fullmatch(r"\.[A-Za-z0-9]{1,5}", ext) else raw) or "file"


def build_name(template: str, *, index: int, stem: str, url: str, sha: str, row: dict, extension: str, used: set[str]) -> str:
    """{name}, {index}, {host}, {hash} and {field:path}, where path is a field of the dataset row."""
    values = {"name": stem, "index": f"{index:05d}", "host": urlsplit(url).hostname or "", "hash": sha[:12]}
    text = re.sub(r"\{field:([^}]+)\}", lambda m: str(first(dig(row, m.group(1))) or ""), template)
    text = re.sub(r"\{(name|index|host|hash)\}", lambda m: values[m.group(1)], text)
    base = clean(text) or f"file-{index:05d}"
    name, n = base + extension, 2
    while name.lower() in used:
        name, n = f"{base}-{n}{extension}", n + 1
    used.add(name.lower())
    return name


def dig(value, path: str):
    """All values at a dotted path. Lists are walked, so images.url works on a list of images."""
    found = [value]
    for part in path.split("."):
        step = []
        for v in found:
            for x in v if isinstance(v, list) else [v]:
                if isinstance(x, dict) and part in x:
                    step.append(x[part])
        found = step
    out = []
    for v in found:
        out.extend(v if isinstance(v, list) else [v])
    return out


def first(values):
    return next((v for v in values if v not in (None, "")), None)


def is_url(v) -> bool:
    if not isinstance(v, str) or not re.match(r"https?://", v.strip(), re.I):
        return False
    try:
        return bool(urlsplit(v.strip()).hostname)
    except ValueError:
        return False


async def check_host(url: str, allow_private: bool) -> None:
    try:
        parts = urlsplit(url)
        host, port = parts.hostname, parts.port
    except ValueError:
        raise FileError("This is not a valid web address.") from None
    if parts.scheme not in ("http", "https") or not host:
        raise FileError("Only http and https addresses can be downloaded.")
    if allow_private:
        return
    try:
        infos = await asyncio.get_running_loop().getaddrinfo(host, port or 443, type=socket.SOCK_STREAM)
    except (OSError, UnicodeError):
        raise FileError(f"The site {host} does not exist or its DNS is not answering.") from None
    if any(not ipaddress.ip_address(i[4][0].split("%")[0]).is_global for i in infos):
        raise FileError("This address points to a private network, so it was not opened.")


def convert(data: bytes, opt: Options) -> tuple[bytes, str, str, int, int, str]:
    """Resize and re-encode. Returns data, type, extension, width, height, note. Empty type: left as it was."""
    try:
        im = Image.open(io.BytesIO(data))
        im.load()
    except (UnidentifiedImageError, OSError, ValueError, SyntaxError, Image.DecompressionBombError) as e:
        big = isinstance(e, Image.DecompressionBombError)
        raise FileError("The image is too large to open safely." if big else "The image file is damaged or incomplete.") from None
    if opt.image_format == "original" and not (opt.max_width or opt.max_height):
        return data, "", "", im.width, im.height, ""
    if getattr(im, "is_animated", False):
        return data, "", "", im.width, im.height, "Animated image kept as it was."
    source = (im.format or "").upper()
    im = ImageOps.exif_transpose(im)
    box = (opt.max_width or im.width, opt.max_height or im.height)
    resized = im.width > box[0] or im.height > box[1]
    if opt.image_format == "original":
        match = next((k for k, v in IMAGE_FORMATS.items() if v[0] == source), None)
        if not match:
            return data, "", "", im.width, im.height, f"{source or 'This format'} kept as it was."
        if not resized:
            return data, "", "", im.width, im.height, ""
        target = match
    else:
        target = opt.image_format
    if resized:
        im = im.convert("RGBA" if "transparency" in im.info or im.mode in ("RGBA", "LA", "PA") else "RGB")
        im.thumbnail(box, Image.Resampling.LANCZOS)
    pil, kind, ext = IMAGE_FORMATS[target]
    alpha = im.mode in ("RGBA", "LA", "PA") or "transparency" in im.info
    if target == "jpeg" and alpha:
        im = im.convert("RGBA")
        flat = Image.new("RGB", im.size, "white")
        flat.paste(im, mask=im.getchannel("A"))
        im = flat
    else:
        im = im.convert("RGBA" if alpha else "RGB")
    out = io.BytesIO()
    im.save(out, pil, **({"optimize": True} if target == "png" else {"quality": opt.quality}))
    return out.getvalue(), kind, ext, im.width, im.height, ""


class Downloader:
    def __init__(self, opt: Options, concurrency: int = 10, per_host: int = 4, client: httpx.AsyncClient | None = None):
        self.opt = opt
        self.hosts: dict[str, asyncio.Semaphore] = defaultdict(lambda: asyncio.Semaphore(per_host))
        self.cpu = asyncio.Semaphore(2)
        self.client = client or httpx.AsyncClient(timeout=httpx.Timeout(opt.timeout, connect=15), follow_redirects=False, limits=httpx.Limits(max_connections=concurrency),
                                                  headers={"User-Agent": "Mozilla/5.0 (compatible; BulkFileDownloader/1.0)", "Accept": "*/*"})

    async def _once(self, url: str) -> tuple[bytes, httpx.Response, str]:
        for _ in range(8):
            await check_host(url, self.opt.allow_private)
            headers = {"Referer": self.opt.referer} if self.opt.referer else {}
            async with self.client.stream("GET", url, headers=headers) as r:
                if r.is_redirect:
                    url = urljoin(url, r.headers["location"])
                    continue
                if r.status_code >= 400:
                    raise httpx.HTTPStatusError(str(r.status_code), request=r.request, response=r)
                limit, buf = self.opt.max_bytes, bytearray()
                too_big = FileError(f"The file is larger than the {limit // 1048576} MB limit.")
                if (r.headers.get("content-length") or "0").isdigit() and int(r.headers.get("content-length") or 0) > limit:
                    raise too_big
                async for chunk in r.aiter_bytes(65536):
                    buf += chunk
                    if len(buf) > limit:
                        raise too_big
                return bytes(buf), r, url
        raise FileError("The address redirects too many times.")

    async def fetch(self, url: str) -> Saved:
        url = url.strip()
        try:
            host = urlsplit(url).hostname or ""
        except ValueError:
            raise FileError("This is not a valid web address.") from None
        async with self.hosts[host]:
            for attempt in range(self.opt.retries + 1):
                try:
                    # The client timeout only covers silence. This one covers a server that drips bytes forever.
                    async with asyncio.timeout(self.opt.timeout * 5):
                        data, r, final = await self._once(url)
                    break
                except httpx.HTTPStatusError as e:
                    code = e.response.status_code
                    if code not in RETRY_STATUS or attempt == self.opt.retries:
                        why = {401: "it asks for a login", 403: "the site refused access", 404: "the file does not exist", 410: "the file was removed", 429: "the site is limiting requests"}.get(code, "the site returned an error")
                        raise FileError(f"HTTP {code}: {why}.") from None
                    after = e.response.headers.get("retry-after", "")
                    wait = min(int(after), 30) if after.isdigit() else 2 ** attempt
                except (httpx.TransportError, TimeoutError) as e:
                    if attempt == self.opt.retries:
                        slow = isinstance(e, (httpx.TimeoutException, TimeoutError))
                        raise FileError("The site took too long to answer." if slow else "The connection to the site failed.") from None
                    wait = 2 ** attempt
                except (httpx.InvalidURL, httpx.DecodingError):
                    raise FileError("The address or the answer of the site is not valid.") from None
                await asyncio.sleep(wait)
        if not data:
            raise FileError("The site returned an empty file.")
        kind = sniff(data[:1024], r.headers.get("content-type", ""))
        if kind == "text/html" and not self.opt.allow_html:
            raise FileError("The address returned a web page, not a file. It may need a login or may have expired.")
        if self.opt.allowed and group(kind) not in self.opt.allowed:
            raise FileError(f"Skipped: the file is {kind}, which is not one of the types you asked for.")
        size, note, w, h, converted = len(data), "", None, None, False
        ext = EXT.get(kind) or mimetypes.guess_extension(kind) or os.path.splitext(urlsplit(final).path)[1][:6] or ".bin"
        if group(kind) == "image" and kind not in ("image/svg+xml", "image/heic"):
            async with self.cpu:
                data, new, new_ext, w, h, note = await asyncio.to_thread(convert, data, self.opt)
            if new:
                kind, ext, converted = new, new_ext, True
        return Saved(data, kind, ext, name_from(final, r.headers.get("content-disposition", "")), size, final, hashlib.sha256(data).hexdigest(), w, h, converted, note)

    async def close(self) -> None:
        await self.client.aclose()


def zip_parts(files: list[tuple[str, int]], limit: int) -> list[list[str]]:
    """Split names into groups whose size stays under the limit. A file above it gets its own part."""
    parts, size = [[]], 0
    for name, n in files:
        if parts[-1] and size + n > limit:
            parts.append([])
            size = 0
        parts[-1].append(name)
        size += n
    return [p for p in parts if p]
