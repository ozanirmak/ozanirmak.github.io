"""Yeni hedef revizyonlari ve ayrisma uyarilarini Telegram'a gonderir.
TELEGRAM_BOT_TOKEN ve TELEGRAM_CHAT_ID tanimli degilse hicbir sey yapmaz."""
import json, os, httpx

KOK = os.path.join(os.path.dirname(__file__), "..", "finans-analiz", "data")
TOKEN, CHAT = os.environ.get("TELEGRAM_BOT_TOKEN", ""), os.environ.get("TELEGRAM_CHAT_ID", "")
SITE = "https://ozanirmak.github.io/finans-analiz/"


def ana():
    if not (TOKEN and CHAT):
        print("[bildirim] Telegram anahtarı yok, atlandı", flush=True)
        return
    s = json.load(open(os.path.join(KOK, "sinyaller.json"), encoding="utf-8"))
    yol = os.path.join(KOK, "bildirim.json")
    gonderilen = set(json.load(open(yol))) if os.path.exists(yol) else set()
    satir = []
    for r in s.get("revizyonlar", [])[:30]:
        a = f"rev|{r['kurum']}|{r['hisse']}|{r['t']}"
        if a not in gonderilen:
            gonderilen.add(a)
            ok = "▲" if r["degisim"] > 0 else "▼"
            satir.append(f"{ok} {r['hisse']}: {r['kurum']} hedefi {r['eski']:g} → {r['yeni']:g} TL ({r['degisim']:+.1f}%)")
    uy = os.path.join(KOK, "uyarilar.json")
    for x in (json.load(open(uy, encoding="utf-8")).get("uyarilar", []) if os.path.exists(uy) else []):
        if x.get("tur") == "gorus":  # güvenilir kurumun görüş değişikliği
            a = f"gor|{x['kurum']}|{x['varlik']}|{x['t']}"
            if a not in gonderilen:
                gonderilen.add(a)
                satir.append(f"↺ {x['metin']} (güvenilirlik %{x.get('guven')})")
    for x in s.get("ayrisma", []):
        a = f"ayr|{x['t']}|{x['mesaj']}"
        if a not in gonderilen:
            gonderilen.add(a)
            satir.append("⚠ " + x["mesaj"])
    if satir:
        metin = "Rasat\n" + "\n".join(satir[:25]) + f"\n\n{SITE}#sinyal"
        httpx.post(f"https://api.telegram.org/bot{TOKEN}/sendMessage", json={"chat_id": CHAT, "text": metin}, timeout=30)
    json.dump(sorted(gonderilen)[-2000:], open(yol, "w"))
    print(f"[bildirim] {len(satir)} yeni bildirim gönderildi", flush=True)


if __name__ == "__main__":
    ana()
