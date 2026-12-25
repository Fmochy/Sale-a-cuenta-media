import asyncio, http.server, io, threading, unittest, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
from PIL import Image
from src.core import *

def img(fmt="JPEG", size=(1200, 800), mode="RGB", color=(200, 30, 30), **k):
    b = io.BytesIO(); Image.new(mode, size, color).save(b, fmt, **k); return b.getvalue()
def gif():
    b = io.BytesIO(); a = [Image.new("RGB", (40, 40), c) for c in ("red", "green", "blue")]; a[0].save(b, "GIF", save_all=True, append_images=a[1:]); return b.getvalue()
EXIF = Image.Exif(); EXIF[274] = 6
FILES = {"/a.jpg": (200, "image/jpeg", img()), "/wrong": (200, "text/plain", img("PNG", mode="RGBA", color=(0, 0, 0, 0))), "/anim.gif": (200, "image/gif", gif()), "/doc": (200, "application/octet-stream", b"%PDF-1.7 hello"),
         "/login.jpg": (200, "image/jpeg", b"  <!DOCTYPE html><html>login</html>"), "/broken.jpg": (200, "image/jpeg", img()[:900]), "/empty": (200, "image/png", b""), "/turned.jpg": (200, "image/jpeg", img(exif=EXIF)), "/big": (200, "application/zip", b"PK\x03\x04" + b"0" * 3_000_000)}
HITS = {}
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        p = self.path.split("?")[0]; HITS[p] = HITS.get(p, 0) + 1
        if p == "/flaky.jpg" and HITS[p] < 3: self.send_response(503); self.end_headers(); return
        if p == "/hop": self.send_response(302); self.send_header("Location", "/a.jpg"); self.end_headers(); return
        if p == "/loop": self.send_response(302); self.send_header("Location", "/loop"); self.end_headers(); return
        code, kind, body = FILES.get("/a.jpg" if p in ("/flaky.jpg", "/named") else p, (404, "text/html", b"no"))
        self.send_response(code); self.send_header("Content-Type", kind)
        if p != "/big": self.send_header("Content-Length", str(len(body)))
        if p == "/named": self.send_header("Content-Disposition", "attachment; filename*=UTF-8''Caf%C3%A9%20rojo.jpg")
        self.end_headers(); self.wfile.write(body)

class T(unittest.TestCase):
    @classmethod
    def setUpClass(c):
        c.s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=c.s.serve_forever, daemon=True).start(); c.b = f"http://127.0.0.1:{c.s.server_port}"
    @classmethod
    def tearDownClass(c): c.s.shutdown(); c.s.server_close()
    def get(self, path, **k):
        async def go():
            d = Downloader(Options(allow_private=True, **k))
            try: return await d.fetch(self.b + path)
            finally: await d.close()
        return asyncio.run(go())
    def fails(self, text, path, **k):
        with self.assertRaises(FileError) as e: self.get(path, **k)
        self.assertIn(text, str(e.exception))
    def test_real_type_beats_header(self):
        f = self.get("/wrong"); self.assertEqual((f.content_type, f.extension), ("image/png", ".png")); self.assertEqual(self.get("/doc").extension, ".pdf")
    def test_untouched_by_default(self): self.assertEqual(self.get("/a.jpg").data, FILES["/a.jpg"][2])
    def test_convert_and_resize(self):
        f = self.get("/a.jpg", image_format="webp", max_width=600); self.assertEqual((f.width, f.height, f.content_type, f.converted), (600, 400, "image/webp", True)); self.assertEqual(Image.open(io.BytesIO(f.data)).size, (600, 400))
        self.assertEqual(self.get("/a.jpg", max_height=80).content_type, "image/jpeg"); self.assertFalse(self.get("/a.jpg", max_width=5000).converted)
    def test_every_format_opens(self):
        for k, v in IMAGE_FORMATS.items(): self.assertEqual(Image.open(io.BytesIO(self.get("/wrong", image_format=k).data)).format, v[0])
    def test_transparent_to_jpeg_is_white(self): self.assertGreater(min(Image.open(io.BytesIO(self.get("/wrong", image_format="jpeg").data)).getpixel((5, 5))), 250)
    def test_phone_rotation(self): f = self.get("/turned.jpg", image_format="png"); self.assertEqual((f.width, f.height), (800, 1200))
    def test_animation_kept(self): f = self.get("/anim.gif", image_format="webp"); self.assertEqual(f.content_type, "image/gif"); self.assertIn("Animated", f.note)
    def test_plain_errors(self):
        self.fails("web page", "/login.jpg"); self.fails("404", "/nope"); self.fails("damaged", "/broken.jpg"); self.fails("empty", "/empty"); self.fails("larger than the 1 MB", "/big", max_bytes=1048576); self.fails("redirects", "/loop"); self.fails("not one of the types", "/doc", allowed={"image"})
    def test_retry_then_ok(self): HITS.pop("/flaky.jpg", 0); self.assertEqual(self.get("/flaky.jpg").content_type, "image/jpeg"); self.assertEqual(HITS["/flaky.jpg"], 3)
    def test_redirect_and_names(self): self.assertEqual(self.get("/hop").original_name, "a"); self.assertEqual(self.get("/named").original_name, "Caf-rojo")
    def test_private_refused(self):
        async def go(u): await check_host(u, False)
        for u in ("http://127.0.0.1/x", "http://169.254.169.254/latest", "http://[::1]/", "http://10.0.0.4/", "ftp://example.com/a"):
            with self.assertRaises(FileError): asyncio.run(go(u))
    def test_names(self):
        used = set(); k = dict(index=3, stem="photo", url="https://x.com/a", sha="abc" * 9, row={"sku": "A/1", "v": [{"id": 7}]}, extension=".jpg", used=used)
        self.assertEqual(build_name("{field:sku}-{name}", **k), "A-1-photo.jpg"); self.assertEqual(build_name("{field:sku}-{name}", **k), "A-1-photo-2.jpg"); self.assertEqual(build_name("{field:v.id}_{index}", **k), "7_00003.jpg"); self.assertEqual(build_name("{field:none}", **k), "file-00003.jpg")
    def test_dig(self): self.assertEqual(dig({"images": [{"u": "a"}, {"u": ["b", "c"]}, 5]}, "images.u"), ["a", "b", "c"]); self.assertEqual(dig({"a": 1}, "b.c"), [])
    def test_zip_parts(self): self.assertEqual(zip_parts([("a", 5), ("b", 5), ("c", 5), ("d", 50)], 10), [["a", "b"], ["c"], ["d"]]); self.assertEqual(zip_parts([], 10), [])
    def test_is_url(self): self.assertTrue(is_url("https://a.com/b")); self.assertFalse(is_url("http://[bad")); self.assertFalse(is_url("data:image/png,xx")); self.assertFalse(is_url(None))

if __name__ == "__main__": unittest.main()
