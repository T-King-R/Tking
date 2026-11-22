import os, math, time, urllib.request, threading
from concurrent.futures import ThreadPoolExecutor, as_completed

URL = "https://cdn.jsdelivr.net/gh/exam-data/CETVocabulary@main/cet_full_list.json"
OUT = r"D:\AI\codex\cet-vocab\scripts\cet_full_list.json"
CHUNK = 128 * 1024
WORKERS = 8

# 先拿总长度
req = urllib.request.Request(URL, method="HEAD")
with urllib.request.urlopen(req, timeout=60) as r:
    TOTAL = int(r.headers["Content-Length"])
N = math.ceil(TOTAL / CHUNK)
print(f"TOTAL={TOTAL} CHUNK={CHUNK} N={N}", flush=True)

PARTS = OUT + ".parts"
os.makedirs(PARTS, exist_ok=True)

def fetch(i):
    s = i * CHUNK
    e = min((i + 1) * CHUNK, TOTAL) - 1
    want = e - s + 1
    path = os.path.join(PARTS, f"p{i:04d}")
    if os.path.exists(path) and os.path.getsize(path) == want:
        return i
    for a in range(5):
        try:
            req = urllib.request.Request(URL, headers={"Range": f"bytes={s}-{e}", "User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=90) as r:
                data = r.read()
            if len(data) != want:
                raise RuntimeError(f"short {len(data)}/{want}")
            tmp = path + ".tmp"
            with open(tmp, "wb") as f:
                f.write(data)
            os.replace(tmp, path)
            return i
        except Exception as ex:
            if a == 4:
                raise
            time.sleep(1)
    return i

t0 = time.time()
with ThreadPoolExecutor(max_workers=WORKERS) as ex:
    futs = [ex.submit(fetch, i) for i in range(N)]
    for n, f in enumerate(as_completed(futs), 1):
        f.result()
        if n % 5 == 0 or n == N:
            print(f"{n}/{N} elapsed={time.time()-t0:.0f}s", flush=True)

with open(OUT, "wb") as out:
    for i in range(N):
        with open(os.path.join(PARTS, f"p{i:04d}"), "rb") as f:
            out.write(f.read())
size = os.path.getsize(OUT)
print(f"DONE size={size} expect={TOTAL} ok={size==TOTAL}", flush=True)
