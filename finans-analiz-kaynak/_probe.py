import httpx, re
c = httpx.Client(timeout=40, follow_redirects=True, headers={"User-Agent": "RasatBot/1.0 (+https://ozanirmak.github.io/finans-analiz/)"})
for u in ["https://www.foreks.com/analizler/piyasa-raporlari/", "https://www.foreks.com/analizler/hisse-tahminleri/"]:
    t = c.get(u).text.replace("\\u002F", "/")
    a = re.findall(r'/[a-z]+/detay/[0-9a-f]{20,}/[A-Z]+/tr/[^"\'\s<\\\\]+', t)
    print("URL", u, "linkler", len(set(a)), sorted(set(re.findall(r'-(\d\d-\d\d-\d\d)/', " ".join(a))))[:2], sorted(set(re.findall(r'-(\d\d-\d\d-\d\d)/', " ".join(a))))[-2:])
    print("  ornek", list(dict.fromkeys(a))[:3])
    s = re.sub(r"<script.*?</script>|<style.*?</style>", " ", t, flags=re.S); s = re.sub(r"<[^>]+>", " ", s); s = re.sub(r"\s+", " ", s)
    i = s.find("Hedef"); print("  metin", s[i-200:i+700] if i > 0 else s[3000:3800])
    print("  nextdata", "__NEXT_DATA__" in t, "__NUXT__" in t, len(re.findall(r'"_id"', t)))
