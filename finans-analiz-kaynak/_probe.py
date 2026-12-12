import httpx, re
c = httpx.Client(timeout=40, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0 (compatible; RasatArsiv/1.0)"})
for u in ["https://arastirma.isyatirim.com.tr/2026/11/05/piyasalarda-bugun-05-11-2026/", "https://arastirma.isyatirim.com.tr/2025/06/10/piyasalarda-bugun-10-06-2025/", "https://arastirma.isyatirim.com.tr/2024/03/12/piyasalarda-bugun-12-03-2024/", "https://arastirma.isyatirim.com.tr/2026/10/12/fx-teknik-analiz-raporu-12-10-2026/"]:
    h = c.get(u).text
    print("URL", u, len(h), "ozel", "Müşterilere Özel" in h, "uye", h.count("Giriş Yap"))
    print("  pdf", re.findall(r'(?:href|src|data-[a-z-]+)="([^"]+\.pdf[^"]*)"', h)[:5])
    print("  diger", sorted(set(re.findall(r'https?://[^"\s]+?(?:uploads|Documents|dosya|rapor)[^"\s]*', h)))[:6])
    i = h.find("entry-content"); print("  icerik", re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", h[i:i+1500]))[:400])
