"""4 magazanin bilezik fiyatini bu bilgisayardan okur, GitHub'daki ons-data-pc dalina yazar."""
import json, os, re, shutil, subprocess, sys, time, datetime as dt
from pathlib import Path
from playwright.sync_api import sync_playwright

URLS = {
    "Trendyol": "https://www.trendyol.com/milenyum/10-gr-22-ayar-ajda-bilezik-mucevher-p-117435799?merchantId=107131&itemNumber=189105289&boutiqueId=61",
    "Hepsiburada": "https://www.hepsiburada.com/ahlatci-10-gr-22-ayar-3-mm-kibrit-copu-bilezik-p-HBCV000012R16J?magaza=AHLATCI",
    "n11": "https://www.n11.com/urun/ahlatci-10-gr-22-ayar-3-mm-kibrit-copu-bilezik-19291978?magaza=ahlatcikuyumculuk",
    "idefix": "https://www.idefix.com/10-gr-22-ayar-ajda-bilezik-milenyum-mucevher-p-5684269?vendorId=5397",
}
ARALIK = 300  # saniye
VERI = Path(__file__).resolve().parent / "veri"
GIT = shutil.which("git") or r"C:\Program Files\Git\cmd\git.exe"

def bar(i, n, yazi):
    dolu = int(30 * i / n)
    print(f"[{'#' * dolu}{'.' * (30 - dolu)}] %{100 * i // n:3d}  {yazi}", flush=True)

def git(*a, check=True):
    return subprocess.run([GIT, "-C", str(VERI), *a], check=check)

def hazirla():
    VERI.mkdir(exist_ok=True)
    if not (VERI / ".git").exists():
        git("init", "-q", "-b", "ons-data-pc")
        git("remote", "add", "origin", "https://github.com/ozanirmak/ozanirmak.github.io.git")
        git("config", "user.name", "ozanirmak")
        git("config", "user.email", "ozanirmak@gmail.com")

def oku(page, url):
    page.goto(url, wait_until="domcontentloaded", timeout=45000)
    page.wait_for_timeout(3000)
    for t in page.eval_on_selector_all('script[type="application/ld+json"]', "e=>e.map(x=>x.textContent)"):
        m = re.search(r'"@type"\s*:\s*"Offer".{0,600}?"price"\s*:\s*"?([\d.]+)', t, re.S)
        if m and 20000 < float(m.group(1)) < 500000:
            return float(m.group(1))
    raise RuntimeError("fiyat bulunamadi: " + page.title()[:60])

def tur(data):
    n = len(URLS) + 1
    with sync_playwright() as p:
        # Bilgisayardaki Edge kullanilir; pencere ekran disinda acilir.
        b = p.chromium.launch(channel="msedge", headless=False, args=["--window-position=-32000,-32000"])
        page = b.new_page(locale="tr-TR")
        for i, (ad, url) in enumerate(URLS.items()):
            bar(i, n, f"{ad} fiyati okunuyor...")
            item = data.setdefault(ad, {})
            item["url"] = url
            try:
                item["price"] = oku(page, url)
                item["time"] = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
                item.pop("error", None)
                print(f"    {ad}: {item['price']:,.2f} TL", flush=True)
            except Exception as e:
                item["error"] = str(e).splitlines()[0][:150]
                print(f"    {ad}: OKUNAMADI - {item['error']}", flush=True)
        b.close()
    bar(len(URLS), n, "GitHub'a gonderiliyor...")
    (VERI / "prices.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    git("add", "prices.json")
    var = git("rev-parse", "-q", "--verify", "HEAD", check=False).returncode == 0
    git("commit", "-q", "--allow-empty", "-m", "fiyatlar", *(["--amend"] if var else []))
    ok = git("push", "-qf", "origin", "ons-data-pc", check=False).returncode == 0
    bar(n, n, "TUR BITTI - site guncellendi." if ok else "TUR BITTI - GitHub'a GONDERILEMEDI.")

hazirla()
try:
    data = json.loads((VERI / "prices.json").read_text(encoding="utf-8"))
except Exception:
    data = {}
while True:
    try:
        tur(data)
    except Exception as e:
        print("HATA:", str(e).splitlines()[0], flush=True)
    if "--once" in sys.argv:
        break
    print(f"Sonraki tur {ARALIK // 60} dakika sonra. Durdurmak icin pencereyi kapat.\n", flush=True)
    time.sleep(ARALIK)
