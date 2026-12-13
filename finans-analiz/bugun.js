"use strict";
/* "Bugün" ekranı: kişinin seçtiği piyasaya göre sade, her gün bakılacak özet. */
const PROFIL = {
  altin: {ad: "Altın", v: "XAUUSD", ikon: "◉", alt: "Ons ve gram altın, kurumların ortak görüşü"},
  borsa: {ad: "Borsa", v: "XU100", ikon: "▤", alt: "BIST 100, izleme listen, hedef revizyonları"},
  doviz: {ad: "Döviz", v: "USDTRY", ikon: "₺", alt: "Dolar/TL için destek, direnç ve yön"},
  faiz: {ad: "Faiz", v: null, ikon: "%", alt: "Politika faizi, enflasyon beklentisi, reel getiri"},
  hepsi: {ad: "Hepsi", v: null, ikon: "✦", alt: "Üç piyasanın özeti tek ekranda"}
};
const sakla = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const oku = (k, d) => { try { const x = localStorage.getItem(k); return x ? JSON.parse(x) : d; } catch { return d; } };
let GN = null, BG = null, UY = null, sekDonem = oku("am_sek", "a1"), profil = oku("am_profil", null), gramGoster = oku("am_gram", true);
const sonZiyaret = oku("am_son", null);
sakla("am_son", new Date().toISOString());

const ok = y => y === "yukari" ? "▲" : y === "asagi" ? "▼" : "◆";
const yzd2 = v => v == null ? "—" : (v > 0 ? "+" : v < 0 ? "−" : "") + "%" + Math.abs(v).toLocaleString("tr-TR", {maximumFractionDigits: 2});
const fiyatYaz = (v, birim) => v == null ? "—" : (birim === "$" ? "$" : "") + fmt(v, v < 100 ? 2 : 0) + (birim === "₺" ? " ₺" : "");

function spark(seri, h = 64) {
  if (!seri || seri.length < 2) return "";
  const d = seri.map(x => x[1]), lo = Math.min(...d), hi = Math.max(...d), W = 600, y = v => 4 + (hi - v) / ((hi - lo) || 1) * (h - 8);
  const pts = d.map((v, i) => `${(i / (d.length - 1) * W).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const renk = d[d.length - 1] >= d[0] ? "#22C38E" : "#F23645";
  return `<svg class="zoom b-spark" viewBox="0 0 ${W} ${h}" preserveAspectRatio="none" role="img" aria-label="Son 90 gün"><defs><linearGradient id="sg${h}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${renk}" stop-opacity=".28"/><stop offset="1" stop-color="${renk}" stop-opacity="0"/></linearGradient></defs><polygon points="0,${h} ${pts} ${W},${h}" fill="url(#sg${h})"/><polyline points="${pts}" fill="none" stroke="${renk}" stroke-width="2" vector-effect="non-scaling-stroke"/><text x="4" y="${h - 4}">${gunAd(seri[0][0])}</text><text x="${W - 4}" y="${h - 4}" text-anchor="end">${gunAd(seri[seri.length - 1][0])}</text></svg>`;
}

function hero(v, d, buyuk = true) {
  const gram = v === "XAUUSD" && d.gram && gramGoster;
  const f = gram ? d.gram.fiyat : d.fiyat, dg = gram ? d.gram.degisim : d.degisim, seri = gram ? d.gram.seri : d.seri;
  return `<section class="b-kart b-hero">
    <div class="b-hero-ust"><div><h2>${gram ? "Gram altın" : esc(d.ad)}</h2><small>${d.tarih ? gunAd(d.tarih) + " raporları" : "Rapor bekleniyor"} · ${d.kurum || 0} kurum</small></div>
      ${v === "XAUUSD" && d.gram ? `<div class="b-ikili" role="group"><button data-gram="1" class="${gram ? "on" : ""}">Gram ₺</button><button data-gram="0" class="${gram ? "" : "on"}">Ons $</button></div>` : ""}</div>
    <div class="b-fiyat"><span class="mono">${gram ? fmt(f, 2) + " ₺" : fiyatYaz(f, d.birim)}</span><span class="b-deg ${dg > 0 ? "d" : dg < 0 ? "r" : ""}">${dg == null ? "" : (dg > 0 ? "▲ " : dg < 0 ? "▼ " : "") + yzd2(dg)}</span></div>
    ${buyuk ? `<div class="grafik b-grafik">${spark(seri)}</div>` : ""}
    <div class="b-cumle"><h5>Günün özeti${d.cumle_kaynak === "yz" ? ` <span class="b-yz">yapay zekâ ile özetlendi</span>` : ""}</h5><p>${esc(d.cumle || "")}</p></div>
  </section>`;
}

function pusula(d, v) {
  const p = d.fiyat, ds = d.medyan_destek, rs = d.medyan_direnc;
  if (!p || (!ds && !rs)) return `<section class="b-kart"><h4>Pusula</h4><p class="b-bos">Bugün ortak destek/direnç çıkarılabilecek kadar rapor yok.</p></section>`;
  const vals = [p, ds, rs].filter(x => x != null), lo = Math.min(...vals) * 0.997, hi = Math.max(...vals) * 1.003, x = v => ((v - lo) / (hi - lo) * 100).toFixed(2);
  const yer = rs && p > rs ? "Fiyat ortak direncin üzerinde: kurumların beklediği aralığın dışına çıktı." : ds && p < ds ? "Fiyat ortak desteğin altında: aralığın dışına düştü." : "Fiyat kurumların ortak aralığı içinde.";
  return `<section class="b-kart"><h4>Pusula <span class="not">${v === "XAUUSD" ? "ons altın ($) · " : ""}kurumların ortak destek ve direnci</span></h4>
    <div class="b-pusula">
      ${ds && rs ? `<div class="b-bant" style="left:${x(ds)}%;width:${x(rs) - x(ds)}%"></div>` : ""}
      ${ds ? `<div class="b-isaret d" style="left:${x(ds)}%"><i></i><span>Destek<br><b class="mono">${fmt(ds, ds < 100 ? 2 : 0)}</b><em>${yzd2((ds / p - 1) * 100)}</em></span></div>` : ""}
      ${rs ? `<div class="b-isaret r" style="left:${x(rs)}%"><i></i><span>Direnç<br><b class="mono">${fmt(rs, rs < 100 ? 2 : 0)}</b><em>${yzd2((rs / p - 1) * 100)}</em></span></div>` : ""}
      <div class="b-simdi" style="left:${x(p)}%"><i></i><span class="mono">${fmt(p, p < 100 ? 2 : 0)}</span></div>
    </div><p class="b-not">${yer}</p></section>`;
}

function oylama(d) {
  const o = d.oylama || {}, n = (o.yukari || 0) + (o.yatay || 0) + (o.asagi || 0);
  if (!n) return `<section class="b-kart"><h4>Kurum oylaması</h4><p class="b-bos">Bugün bu piyasa için yön bildiren kurum yok.</p></section>`;
  const w = k => (o[k] || 0) / n * 100;
  return `<section class="b-kart"><h4>Kurum oylaması <span class="not">${n} kurum yön bildirdi</span></h4>
    <div class="b-oy"><i class="d" style="width:${w("yukari")}%"></i><i class="y" style="width:${w("yatay")}%"></i><i class="r" style="width:${w("asagi")}%"></i></div>
    <div class="b-oy-etk"><span class="d">▲ Yukarı <b>${o.yukari || 0}</b></span><span>◆ Yatay <b>${o.yatay || 0}</b></span><span class="r">▼ Aşağı <b>${o.asagi || 0}</b></span></div>${guvenilirOy(d)}</section>`;
}
function guvenilirOy(d) {
  const g = d.guvenilir_oylama;
  if (!g || !(g.kurumlar || []).length) return `<p class="b-gv-yok">Karnesi güvenilir (%60+) kurumlardan son 14 günde bu piyasa için yön görüşü yok.</p>`;
  const net = g.yukari - g.asagi, yon = net > 0.05 ? ["yukari", "Yukarı"] : net < -0.05 ? ["asagi", "Aşağı"] : ["yatay", "Kararsız"];
  return `<div class="b-gv"><h5>Güvenilir kurumlara göre <b class="${yon[0] === "yukari" ? "d" : yon[0] === "asagi" ? "r" : ""}">${yon[1]}</b></h5>
    ${g.kurumlar.map(k => `<button class="b-gv-k" data-rid="${esc(k.id)}" data-url="${esc(k.url || "")}"><span class="b-yon ${k.yon}">${ok(k.yon)}</span>${esc(k.kurum)}${typeof guvenRozet === "function" ? guvenRozet(k.guven) : ""}<small>${esc(k.t)}</small></button>`).join("")}
    <small class="not">Karnesi en az %60 olan kurumların son görüşü; güvenilirliği yüksek olanın sözü daha çok sayılır.</small></div>`;
}
function uyarilar(p) {
  const l = ((UY && UY.uyarilar) || []).filter(x => p === "hepsi" || (p === "altin" && x.varlik === "XAUUSD") || (p === "doviz" && x.varlik === "USDTRY") ||
    (p === "borsa" && x.varlik !== "XAUUSD" && x.varlik !== "USDTRY")).slice(0, 6);
  if (!l.length || p === "faiz") return "";
  const ik = {gorus: "↺", revizyon: "◎", seviye: "≡"};
  return `<section class="b-kart b-genis b-uyari"><h4>Önemli değişiklikler <span class="not">son 30 gün</span></h4>
    ${l.map(x => `<${x.id ? `button data-rid="${esc(x.id)}" data-url="${esc(x.url || "")}"` : "div"} class="b-uy"><span class="b-uy-ik">${ik[x.tur] || "•"}</span><span>${esc(x.metin)}${x.guven != null ? ` <span class="not">· güvenilirlik %${x.guven}</span>` : ""}</span><small>${esc((x.t || "").slice(0, 10))}</small></${x.id ? "button" : "div"}>`).join("")}</section>`;
}

function gorusler(d, baslik = "Kurumlar ne diyor") {
  const l = (d.gorusler || []).slice(0, 6);
  if (!l.length) return "";
  return `<section class="b-kart b-genis" id="b-gorus"><h4>${baslik} <span class="not">dokun, ayrıntılı yorumu aç</span></h4>
    ${l.map(g => `<button class="b-gorus" data-rid="${esc(g.id)}" data-url="${esc(g.url || "")}"><span class="b-yon ${g.yon || "yatay"}">${g.yon ? ok(g.yon) : "•"}</span>
      <span class="b-g-ic"><b>${esc(g.kurum)}${g.guven != null && typeof guvenRozet === "function" ? " " + guvenRozet(g.guven) : ""}</b><small>${esc(g.baslik)} · ${(g.t || "").slice(11, 16)}</small><span>${esc(g.ozet || kisa(g.aciklama || "") || "")}</span></span>
      <span class="b-g-y mono ${g.yon === "yukari" ? "d" : g.yon === "asagi" ? "r" : ""}">${g.beklenen != null ? yzd2(g.beklenen) : ""}</span></button>`).join("")}</section>`;
}

function konular(d) {
  if (!(d.konular || []).length) return "";
  return `<section class="b-kart"><h4>Raporların gündemi</h4><div class="b-konu">${d.konular.map(([k, n]) => `<span>${esc(k)} <b>${n}</b></span>`).join("")}</div></section>`;
}

function izleme() {
  const liste = oku("am_izle", []), hs = (GN.borsa && GN.borsa.hisseler) || [];
  const kons = {}; ((SN && SN.konsensus) || []).forEach(k => kons[k.hisse] = k);
  const sev = {}; ((SN && SN.seviye_konsensus) || []).forEach(k => sev[k.hisse] = k);
  const fyt = k => { const s = FY && FY.hisse && FY.hisse[k]; return s && s.length ? [s[s.length - 1][1], s.length > 1 ? (s[s.length - 1][1] / s[s.length - 2][1] - 1) * 100 : null] : [null, null]; };
  const sat = liste.map(k => { const [p, dg] = fyt(k), c = kons[k], s = sev[k];
    return `<tr><td class="kod">${hisseLink(k)}</td><td class="n">${fmt(p, 2)}</td><td class="n ${dg > 0 ? "d" : dg < 0 ? "r" : ""}">${yzd2(dg)}</td><td class="n">${c ? fmt(c.ort, 2) : "—"}</td><td class="n ${c && c.potansiyel > 0 ? "d" : "r"}">${c ? yzd2(c.potansiyel) : "—"}</td><td class="n d">${s && s.destek ? fmt(s.destek, 2) : "—"}</td><td class="n r">${s && s.direnc ? fmt(s.direnc, 2) : "—"}</td><td><button class="b-sil" data-sil="${esc(k)}" aria-label="${esc(k)} listeden çıkar">✕</button></td></tr>`; }).join("");
  return `<section class="b-kart b-genis"><h4>İzleme listem <span class="not">bu cihazda saklanır</span></h4>
    <form class="b-ekle" id="izle-form"><input id="izle-gir" list="izle-dl" placeholder="Hisse kodu ekle (ör. THYAO)" autocomplete="off" maxlength="6"><datalist id="izle-dl">${hs.map(h => `<option value="${h}">`).join("")}</datalist><button>Ekle</button></form>
    ${liste.length ? `<div class="tablo-sar"><table class="tablo mini"><thead><tr><th>Hisse</th><th class="n">Fiyat</th><th class="n">Gün</th><th class="n">Ort. hedef</th><th class="n">Potansiyel</th><th class="n">Destek</th><th class="n">Direnç</th><th></th></tr></thead><tbody>${sat}</tbody></table></div>` : `<p class="b-bos">Takip ettiğin hisseleri ekle; kurumların hedefi, potansiyel ve en yakın seviyeler burada tek satırda görünsün.</p>`}</section>`;
}

function hareketler() {
  const b = GN.borsa || {}, sat = l => l.map(x => `<div class="b-hrk"><span class="kod">${hisseLink(x.hisse)}</span><span>${esc(x.kurum)}</span><span class="mono">${fmt(x.eski, 2)} → ${fmt(x.yeni, 2)}</span><b class="mono ${x.degisim > 0 ? "d" : "r"}">${yzd2(x.degisim)}</b></div>`).join("");
  const pot = (b.potansiyel || []).slice(0, 6).map(k => `<div class="b-hrk"><span class="kod">${hisseLink(k.hisse)}</span><span>${k.kurum} kurum</span><span class="mono">hedef ${fmt(k.ort, 2)}</span><b class="mono ${k.potansiyel > 0 ? "d" : "r"}">${yzd2(k.potansiyel)}</b></div>`).join("");
  return `<section class="b-kart"><h4>Hedefi yükseltilenler <span class="not">son 7 gün</span></h4>${sat(b.yukselen || []) || `<p class="b-bos">Bu hafta hedef yükseltmesi yakalanmadı.</p>`}</section>
    <section class="b-kart"><h4>Hedefi düşürülenler <span class="not">son 7 gün</span></h4>${sat(b.dusen || []) || `<p class="b-bos">Bu hafta hedef düşürmesi yakalanmadı.</p>`}</section>
    ${pot ? `<section class="b-kart b-genis"><h4>Kurumlara göre en yüksek potansiyel <span class="not">ortalama hedef / son fiyat</span></h4>${pot}</section>` : ""}`;
}

function eposta() {
  const A = window.AM_ABONE || {};
  if (!A.url || !A.anahtar) return "";
  return `<section class="b-kart b-genis b-mail"><div><h3>Her sabah 08:45'te 1 dakikalık özet</h3><p>Altın, borsa ve dolar için kurumların ortak görüşü e-postana gelsin. Ücretsiz, istediğin an tek tıkla bırakırsın.</p></div>
    <form id="mail-form"><input type="email" id="mail-gir" required placeholder="e-posta adresin" autocomplete="email">
      <label class="b-onay"><input type="checkbox" id="mail-onay" required> <span><a class="ilink" href="aydinlatma.html" target="_blank">Aydınlatma metnini</a> okudum; günlük özet e-postası almayı kabul ediyorum.</span></label>
      <button>Abone ol</button><p class="b-sonuc" id="mail-sonuc" role="status"></p></form></section>`;
}

function yeniRapor() {
  if (!sonZiyaret || !R.length) return "";
  const n = R.filter(r => (r.t || "") > sonZiyaret.slice(0, 16)).length;
  return n ? `<div class="b-yeni">Son ziyaretinden beri <b>${n}</b> yeni rapor geldi · <a class="ilink" href="#akis" data-git="akis">raporları gör</a></div>` : "";
}

/* ---------- Derinlik: o varlığı yakından izleyenin seveceği bağlam verileri ---------- */
const dgs = (v, birim = "%") => v == null ? "—" : (v > 0 ? "+" : v < 0 ? "−" : "") + (birim === "%" ? "%" : "") + Math.abs(v).toLocaleString("tr-TR", {maximumFractionDigits: 2}) + (birim !== "%" ? " " + birim : "");
const renkS = v => v == null ? "" : v > 0 ? "d" : v < 0 ? "r" : "";
function miniCizgi(seri, h = 70, renk) {
  if (!seri || seri.length < 2) return "";
  const d = seri.map(x => x[1]), lo = Math.min(...d), hi = Math.max(...d), W = 400, y = v => 6 + (hi - v) / ((hi - lo) || 1) * (h - 20);
  const r = renk || (d[d.length - 1] >= d[0] ? "#22C38E" : "#F23645");
  return `<div class="grafik b-mg"><svg class="zoom" viewBox="0 0 ${W} ${h}" preserveAspectRatio="none" role="img"><polyline fill="none" stroke="${r}" stroke-width="2" vector-effect="non-scaling-stroke" points="${d.map((v, i) => `${(i / (d.length - 1) * W).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}"/><text x="2" y="${h - 3}">${gunAd(String(seri[0][0]).slice(0, 10).length === 7 ? seri[0][0] + "-01" : seri[0][0])}</text><text x="${W - 2}" y="${h - 3}" text-anchor="end">${fmt(d[d.length - 1], 2)}</text></svg></div>`;
}
function metrik(baslik, deger, alt, cizgi, aciklama) {
  return `<section class="b-kart b-metrik"><h4>${baslik}</h4><div class="b-m-deger mono">${deger}</div><div class="b-m-alt">${alt || ""}</div>${cizgi || ""}${aciklama ? `<p class="b-not">${aciklama}</p>` : ""}</section>`;
}
function donemler(o) {
  return `<span class="b-don">${[["g1", "1G"], ["h1", "1H"], ["a1", "1A"], ["yb", "YB"]].map(([k, a]) => `<span>${a} <b class="${renkS(o[k])}">${dgs(o[k])}</b></span>`).join("")}</span>`;
}
function merkezBankalari(m) {
  if (!m || !(m.ulkeler || []).length) return "";
  const l = m.ulkeler, alici = l.filter(x => x.degisim_12a > 0.5).slice(0, 8), satici = l.filter(x => x.degisim_12a < -0.5).sort((a, b) => a.degisim_12a - b.degisim_12a).slice(0, 3);
  const tr = l.find(x => x.kod === "TR"), mx = Math.max(1, ...l.map(x => Math.abs(x.degisim_12a)));
  const satir = x => `<div class="b-mb${x.kod === "TR" ? " tr" : ""}"><span>${esc(x.ulke)}</span><span class="b-mb-bar"><i class="${x.degisim_12a >= 0 ? "d" : "r"}" style="width:${Math.abs(x.degisim_12a) / mx * 100}%"></i></span><b class="mono ${renkS(x.degisim_12a)}">${dgs(x.degisim_12a, "ton")}</b><small class="mono">${fmt(x.ton, 0)} ton</small></div>`;
  const enb = alici[0];
  return `<section class="b-kart b-genis"><h4>Merkez bankaları ne yapıyor <span class="not">son 12 ay, raporlayan ülkeler · ${esc(m.kaynak || "")}</span></h4>
    <p class="b-manset">Takip edilen ${l.length} merkez bankası son 12 ayda net <b class="${renkS(m.toplam_12a)}">${dgs(m.toplam_12a, "ton")}</b> altın ${m.toplam_12a >= 0 ? "ekledi" : "azalttı"}${enb ? `; en büyük alıcı <b>${esc(enb.ulke)}</b> (${dgs(enb.degisim_12a, "ton")})` : ""}.${tr ? ` Türkiye: ${fmt(tr.ton, 0)} ton rezerv, 12 ayda ${dgs(tr.degisim_12a, "ton")}.` : ""}</p>
    <div class="b-mb-l"><h6>En çok alanlar</h6>${alici.map(satir).join("")}${satici.length ? `<h6>Azaltanlar</h6>${satici.map(satir).join("")}` : ""}${tr && !alici.includes(tr) && !satici.includes(tr) ? `<h6>Türkiye</h6>${satir(tr)}` : ""}</div>
    <p class="b-not">Rezervler IMF'e bildirilen resmî verilerdir; ülkeler 1–3 ay gecikmeli raporlar. Son dönem: ${esc(l[0].donem)}.</p></section>`;
}
function dolarTahmin(D, K) {
  const P = D.pka || {}, simdi = K.USDTRY ? K.USDTRY.deger : (GN.varliklar.USDTRY || {}).fiyat, kt = GN.dolar_tahminleri || [];
  if (!(P.kur || []).length && !kt.length) return "";
  const fark = v => simdi ? `<em class="${v >= simdi ? "r" : "d"}">${dgs((v / simdi - 1) * 100)}</em>` : "";
  return `<section class="b-kart b-genis"><h4>Dolar/TL için tahminler <span class="not">bugünkü kur ${fmt(simdi, 2)} ₺'ye göre</span></h4>
    ${(P.kur || []).length ? `<div class="b-tahmin">${P.kur.map(x => `<div><h6>TCMB anketi · ${esc(x.ufuk)}</h6><b class="mono">${fmt(x.simdi, 2)} ₺</b>${fark(x.simdi)}<small>önceki ankette ${fmt(x.onceki, 2)} ₺</small></div>`).join("")}</div>
      <p class="b-not">${esc(P.kaynak || "")}${P.donem ? " · " + esc(P.donem) : ""}: bankalar, finans kuruluşları ve reel sektör temsilcilerinin ortalama beklentisi.</p>` : ""}
    ${kt.length ? `<h6 class="b-alt-bas">Aracı kurum raporlarındaki tahminler</h6>${kt.slice(0, 8).map(x => `<button class="b-gorus" data-rid="${esc(x.id)}"><span class="b-yon yukari">₺</span><span class="b-g-ic"><b>${esc(x.kurum)}</b><small>${esc(x.ufuk)} · ${gunAd(gun(x.t))}</small></span><span class="b-g-y mono">${fmt(x.deger, 2)} ₺</span></button>`).join("")}` : `<p class="b-not">Aracı kurum raporlarında açık kur tahmini yakalandıkça burada listelenir.</p>`}</section>`;
}

function faizEkrani() {
  const D = (BG && BG.doviz) || {}, M = D.makro || {}, P = D.pka || {}, A = (BG && BG.altin) || {};
  const pf = (M.politika_faizi || []).slice(-1)[0], enf = (M.enflasyon || []).slice(-1)[0];
  const e12 = (P.enflasyon || []).find(x => /12 ay/.test(x.ufuk)), eys = (P.enflasyon || []).find(x => /yıl sonu/.test(x.ufuk)), e24 = (P.enflasyon || []).find(x => /24 ay/.test(x.ufuk));
  const pb = (P.faiz || [])[0], fg = (A.karsilastirma || []).find(x => /faiz/i.test(x.ad));
  if (!pf) return `<div class="bos">Faiz verisi hazırlanıyor.</div>`;
  const reel = enf ? pf[1] - enf[1] : null, ileri = e12 ? pf[1] - e12.simdi : null;
  const cumle = `Politika faizi %${fmt(pf[1], 2)}.${pb ? ` Piyasa katılımcıları bu ayki toplantıda %${fmt(pb.simdi, 2)} bekliyor.` : ""}${enf ? ` Yıllık enflasyon %${fmt(enf[1], 1)} olduğu için TL'nin reel faizi ${dgs(reel, "puan")}.` : ""}${ileri != null ? ` 12 ay sonrası enflasyon beklentisine (%${fmt(e12.simdi, 1)}) göre ileriye dönük reel faiz ${dgs(ileri, "puan")}.` : ""}`;
  let h = `<div class="b-izgara"><section class="b-kart b-hero"><div class="b-hero-ust"><div><h2>TCMB politika faizi</h2><small>${esc(pf[0])} · ${esc(M.kaynak || "")}</small></div></div>
      <div class="b-fiyat"><span class="mono">%${fmt(pf[1], 2)}</span>${reel != null ? `<span class="b-deg ${reel > 0 ? "d" : "r"}">reel ${dgs(reel, "puan")}</span>` : ""}</div>
      ${miniCizgi((M.politika_faizi || []).map(x => [x[0] + "-01", x[1]]), 90, "#FFA028")}
      <div class="b-cumle"><h5>Günün özeti</h5><p>${esc(cumle)}</p></div></section>
    <div class="b-yan">
      ${metrik("Enflasyon beklentisi", e12 ? "%" + fmt(e12.simdi, 1) : "—", `<div class="b-don">${[eys, e12, e24].filter(Boolean).map(x => `<span>${esc(x.ufuk)} <b>%${fmt(x.simdi, 1)}</b></span>`).join("")}</div>`, "", `TCMB Piyasa Katılımcıları Anketi${P.donem ? ", " + esc(P.donem) : ""}. Gerçekleşen yıllık enflasyon: ${enf ? "%" + fmt(enf[1], 1) + " (" + esc(enf[0]) + ")" : "—"}.`)}
      ${fg && fg.yb != null ? metrik("TL faizin yılbaşından getirisi", dgs(fg.yb), "Politika faiziyle günlük bileşik, vergi öncesi", "", "Mevduatta banka oranı ve stopaj nedeniyle net getiri bunun altında kalır.") : ""}
    </div></div>`;
  if ((A.karsilastirma || []).length) { const k = A.karsilastirma.filter(x => x.yb != null), mx = Math.max(1, ...k.map(x => Math.abs(x.yb)));
    h += `<section class="b-kart b-genis"><h4>Faiz mi, altın mı, dolar mı, borsa mı? <span class="not">yılbaşından bugüne</span></h4>${k.slice().sort((a, b) => b.yb - a.yb).map(x => `<div class="b-mb b-kars${/faiz/i.test(x.ad) ? " tr" : ""}"><span>${esc(x.ad)}</span><span class="b-mb-bar"><i class="${x.yb >= 0 ? "d" : "r"}" style="width:${Math.abs(x.yb) / mx * 100}%"></i></span><b class="mono ${renkS(x.yb)}">${dgs(x.yb)}</b></div>`).join("")}<p class="b-not">TL faiz satırı politika faiziyle hesaplanan brüt getiridir; diğerleri piyasa fiyatlarıdır.</p></section>`; }
  h += abdFaiz(M);
  if ((P.buyume || []).length) h += `<div class="b-dort">${metrik("Büyüme beklentisi", P.buyume.map(x => `${esc(x.ufuk)}: %${fmt(x.simdi, 1)}`).join(" · "), "Piyasa katılımcılarının GSYH büyüme beklentisi", "", "")}${reelKart(M)}</div>`;
  return h;
}
function ikiCizgi(a, b, adA, adB, h = 150) {
  const ay = x => String(x).slice(0, 7), mb = new Map(b.map(x => [ay(x[0]), x[1]]));
  const l = a.filter(x => mb.has(ay(x[0]))).map(x => [ay(x[0]), x[1], mb.get(ay(x[0]))]);
  if (l.length < 3) return "";
  const v = l.flatMap(x => [x[1], x[2]]), lo = Math.min(0, ...v), hi = Math.max(...v) * 1.08, W = Math.max(320, Math.min(1100, ($("#bugun-ic") || document.body).clientWidth - 48)), L = 38, B = 20;
  const X = i => L + i / (l.length - 1) * (W - L - 8), Y = d => 6 + (hi - d) / (hi - lo) * (h - B - 6);
  let g = [0, .5, 1].map(f => { const d = lo + (hi - lo) * f; return `<line x1="${L}" x2="${W - 8}" y1="${Y(d)}" y2="${Y(d)}" stroke="rgba(255,255,255,.06)"/><text x="${L - 6}" y="${Y(d) + 4}" text-anchor="end">%${fmt(d, 0)}</text>`; }).join("");
  const adim = Math.max(1, Math.ceil(l.length / (W < 500 ? 3 : 5)));
  l.forEach((x, i) => { if (i % adim === 0 || i === l.length - 1) g += `<text x="${X(i)}" y="${h - 4}" text-anchor="${i === l.length - 1 ? "end" : i === 0 ? "start" : "middle"}">${x[0].slice(5, 7)}.${x[0].slice(2, 4)}</text>`; });
  const cz = (k, r) => `<polyline fill="none" stroke="${r}" stroke-width="2.2" points="${l.map((x, i) => `${X(i).toFixed(1)},${Y(x[k]).toFixed(1)}`).join(" ")}"/><circle cx="${X(l.length - 1)}" cy="${Y(l[l.length - 1][k])}" r="3.5" fill="${r}"/>`;
  g += `<polygon fill="rgba(255,160,40,.07)" points="${l.map((x, i) => `${X(i).toFixed(1)},${Y(x[1]).toFixed(1)}`).join(" ")} ${l.slice().reverse().map((x, j) => `${X(l.length - 1 - j).toFixed(1)},${Y(x[2]).toFixed(1)}`).join(" ")}"/>` + cz(1, "#FFA028") + cz(2, "#5B8CFF");
  return `<div class="b-lej"><span><i style="background:#FFA028"></i>${adA} %${fmt(l[l.length - 1][1], 2)}</span><span><i style="background:#5B8CFF"></i>${adB} %${fmt(l[l.length - 1][2], 2)}</span><span class="not">aradaki alan = faiz farkı</span></div><div class="grafik"><svg class="zoom" viewBox="0 0 ${W} ${h}" role="img" aria-label="${adA} ve ${adB} geçmişi">${g}</svg></div>`;
}
function puanDeg(o) {
  const s = o.seri || [], son = s[s.length - 1], geri = n => s[Math.max(0, s.length - 1 - n)], yb = s.find(x => x[0] >= son[0].slice(0, 4) + "-01-01");
  const p = (a, ad) => a ? `<span>${ad} <b class="${renkS(son[1] - a[1])}">${dgs(son[1] - a[1], "puan")}</b></span>` : "";
  return `<span class="b-don">${p(geri(21), "1A")}${p(geri(250), "1Y")}${p(yb, "YB")}</span>`;
}
function abdFaiz(M) {
  const U = (BG && BG.faiz && BG.faiz.abd) || {};
  const fed = (U.politika_faizi || []).slice(-1)[0], tr = (M.politika_faizi || []).slice(-1)[0], ue = (U.enflasyon || []).slice(-1)[0];
  if (!fed) return "";
  const fark = (M.politika_faizi || []).map(x => { const f = (U.politika_faizi || []).find(y => y[0] === x[0]); return f ? [x[0], x[1] - f[1]] : null; }).filter(Boolean);
  const t10 = U.tahvil10, t2 = U.tahvil2, r10 = U.reel10;
  return `<h3 class="b-bolum">Türkiye ve ABD faizi <span>${esc(U.kaynak || "")}</span></h3>
    <section class="b-kart b-genis"><h4>Politika faizi, son 5 yıl <span class="not">aylık · TCMB ve Fed</span></h4>${ikiCizgi(M.politika_faizi || [], U.politika_faizi || [], "TCMB", "Fed", innerWidth < 700 ? 190 : 230)}
      <p class="b-not">TL ile dolar arasındaki faiz farkı ${tr ? `şu an ${fmt(tr[1] - fed[1], 2)} puan` : ""}. Fark açıldıkça TL tutmanın getirisi (carry) artar; daralırsa kur üzerinde baskı artabilir.</p></section>
    <div class="b-dort">
      ${metrik("Fed politika faizi", "%" + fmt(fed[1], 2), `${esc(fed[0])}${ue ? ` · ABD yıllık TÜFE %${fmt(ue[1], 1)} → reel ${dgs(fed[1] - ue[1], "puan")}` : ""}`, miniCizgi((U.politika_faizi || []).map(x => [x[0] + "-01", x[1]]), 70, "#5B8CFF"), "Fed'in faiz indirimi doları zayıflatıp altını ve gelişen piyasaları genelde destekler.")}
      ${t10 ? metrik("ABD 10 yıllık tahvil faizi", "%" + fmt(t10.deger, 2), puanDeg(t10), miniCizgi(t10.seri, 70, "#5B8CFF"), `${t2 ? `2 yıllık %${fmt(t2.deger, 2)}; ${t10.deger - t2.deger >= 0 ? "eğri pozitif" : "eğri ters (resesyon sinyali sayılır)"}. ` : ""}Küresel fonlamanın temel fiyatı.`) : ""}
      ${r10 ? metrik("ABD 10 yıllık reel faiz", "%" + fmt(r10.deger, 2), puanDeg(r10), miniCizgi(r10.seri, 70, "#FFA028"), "Enflasyona endeksli tahvil getirisi; düştükçe getirisi olmayan altın genelde güçlenir.") : ""}
      ${fark.length > 2 ? metrik("TR − ABD faiz farkı", fmt(fark[fark.length - 1][1], 2) + " puan", "Politika faizleri arasındaki fark", miniCizgi(fark.map(x => [x[0] + "-01", x[1]]), 70, "#22C38E"), "") : ""}
    </div>`;
}
function reelKart(M) {
  const s = (M.politika_faizi || []).map((x, i) => [x[0] + "-01", x[1] - (((M.enflasyon || [])[i] || [0, x[1]])[1])]);
  return s.length > 2 ? metrik("Reel faizin seyri", dgs(s[s.length - 1][1], "puan"), "Politika faizi eksi yıllık enflasyon", miniCizgi(s, 70, "#5B8CFF"), "") : "";
}

function derinlik(p) {
  if (!BG) return "";
  const A = BG.altin || {}, B = BG.borsa || {}, D = BG.doviz || {};
  let h = "";
  if (p === "altin") {
    h += merkezBankalari(A.merkez_bankalari);
    h += `<div class="b-dort">`;
    if ((A.karsilastirma || []).length) { const k = A.karsilastirma, mx = Math.max(1, ...k.map(x => Math.abs(x.yb || 0)));
      h += `<section class="b-kart b-metrik"><h4>Yılbaşından beri kim kazandırdı</h4>${k.slice().sort((a, b) => (b.yb || 0) - (a.yb || 0)).map(x => `<div class="b-mb b-kars"><span>${esc(x.ad)}</span><span class="b-mb-bar"><i class="${(x.yb || 0) >= 0 ? "d" : "r"}" style="width:${Math.abs(x.yb || 0) / mx * 100}%"></i></span><b class="mono ${renkS(x.yb)}">${dgs(x.yb)}</b></div>`).join("")}<p class="b-not">Getiriler aynı başlangıçtan (yılbaşı) hesaplanır; gram altın, ons ile dolar kurunun birlikte etkisini taşır.</p></section>`; }
    if (A.altin_gumus) h += metrik("Altın / gümüş oranı", fmt(A.altin_gumus.deger, 1), donemler(A.altin_gumus), miniCizgi(A.altin_gumus.seri, 70, "#FFA028"), "1 ons altınla kaç ons gümüş alınacağı. Oran yüksekse altın gümüşe göre pahalıdır.");
    if (A.reel_faiz) h += metrik("ABD 10 yıllık reel faiz", "%" + fmt(A.reel_faiz.deger, 2), `1 ay ${dgs(A.reel_faiz.deger - (A.reel_faiz.seri[A.reel_faiz.seri.length - 22] || [0, A.reel_faiz.deger])[1], "puan")}`, miniCizgi(A.reel_faiz.seri, 70, "#5B8CFF"), "Enflasyondan arındırılmış faiz. Reel faiz düşerken getirisi olmayan altın genelde güçlenir.");
    if (A.dolar_endeksi) h += metrik("Dolar endeksi (DXY)", fmt(A.dolar_endeksi.deger, 2), donemler(A.dolar_endeksi), miniCizgi(A.dolar_endeksi.seri), "Doların güçlenmesi ons altını genelde baskılar.");
    h += `</div>`;
  }
  if (p === "borsa") {
    const sek = (B.sektorler || []).filter(x => x[sekDonem] != null).sort((a, b) => b[sekDonem] - a[sekDonem]);
    if (sek.length) {
      const mx = Math.max(1, ...sek.map(x => Math.abs(x[sekDonem])));
      h += `<section class="b-kart b-genis"><h4>Sektörler <span class="b-ikili">${[["g1", "1 gün"], ["h1", "1 hafta"], ["a1", "1 ay"], ["yb", "Yılbaşı"]].map(([k, a]) => `<button data-sek="${k}" class="${k === sekDonem ? "on" : ""}">${a}</button>`).join("")}</span></h4>
        <p class="b-not" style="margin:-4px 0 10px">Her sektör, en büyük hisselerinin eşit ağırlıklı ortalamasıdır.</p><div class="b-isi">${sek.map(x => { const v = x[sekDonem], a = Math.min(1, Math.abs(v) / mx) * .55 + .08; return `<div title="${esc((x.hisseler || []).join(", "))}" style="background:${v >= 0 ? `rgba(34,195,142,${a})` : `rgba(242,54,69,${a})`}"><b>${esc(x.ad)}</b><span class="mono">${dgs(v)}</span></div>`; }).join("")}</div></section>`;
    }
    h += `<div class="b-dort">`;
    if (B.usd_bist) h += metrik("Dolar bazlı BIST 100", "$" + fmt(B.usd_bist.deger, 2), donemler(B.usd_bist), miniCizgi(B.usd_bist.seri), "Endeksin dolar karşılığı; kurdaki artıştan arındırılmış gerçek performansı gösterir.");
    if (B.vix) { const v = B.vix.deger; h += metrik("Küresel korku endeksi (VIX)", fmt(v, 1), `<span class="${v > 25 ? "r" : v < 15 ? "d" : ""}">${v > 25 ? "Yüksek gerginlik" : v < 15 ? "Sakin piyasa" : "Normal"}</span> · ${donemler(B.vix)}`, miniCizgi(B.vix.seri, 70, "#FFA028"), "ABD hisse opsiyonlarının beklediği oynaklık. Yükselişi gelişen piyasalardan çıkışla birlikte görülür."); }
    h += `</div>`;
  }
  if (p === "doviz") {
    const K = D.kurlar || {};
    h += dolarTahmin(D, K);
    if (Object.keys(K).length) h += `<section class="b-kart b-genis"><h4>Kur panosu</h4><div class="b-kurlar">${[["USDTRY", "Dolar/TL"], ["EURTRY", "Euro/TL"], ["GBPTRY", "Sterlin/TL"], ["SEPET", "Sepet (½$ + ½€)"]].filter(([k]) => K[k]).map(([k, a]) => `<div><h6>${a}</h6><b class="mono">${fmt(K[k].deger, 4)}</b>${donemler(K[k])}${miniCizgi(K[k].seri, 50)}</div>`).join("")}</div></section>`;
    const M = D.makro || {}, pf = (M.politika_faizi || []).slice(-1)[0], enf = (M.enflasyon || []).slice(-1)[0];
    h += `<div class="b-dort">`;
    const taze = x => x && (new Date() - new Date(x[0] + "-15")) / 864e5 < 200;
    if (taze(pf) && taze(enf)) h += metrik("TL'nin reel faizi", dgs(pf[1] - enf[1], "puan"), `Politika faizi %${fmt(pf[1], 2)} (${esc(pf[0])}) · yıllık TÜFE %${fmt(enf[1], 2)} (${esc(enf[0])})`, miniCizgi((M.politika_faizi || []).map((x, i) => [x[0], x[1] - (((M.enflasyon || [])[i] || [0, 0])[1])]), 70, "#5B8CFF"), "Politika faizi ile enflasyon farkı. Pozitif ve yükselen reel faiz TL'yi destekler. Kaynak: BIS.");
    if (K.USDTRY && K.USDTRY.yb != null) h += metrik("Kurdaki yıllık tempo", dgs(K.USDTRY.yb), "Dolar/TL'nin yılbaşından bu yana değişimi", "", pf ? `Politika faizi %${fmt(pf[1], 2)} iken TL mevduatın kur artışına göre avantajını gösterir.` : "");
    if (BG.altin && BG.altin.dolar_endeksi) h += metrik("Dolar endeksi (DXY)", fmt(BG.altin.dolar_endeksi.deger, 2), donemler(BG.altin.dolar_endeksi), miniCizgi(BG.altin.dolar_endeksi.seri), "Doların dünya paralarına karşı gücü.");
    h += `</div>`;
  }
  return h ? `<h3 class="b-bolum" id="b-derin">Derinlik <span>${{altin: "altını yakından izleyenler için", borsa: "borsanın iç dinamikleri", doviz: "kurun arkasındaki veriler"}[p]}</span></h3>${h}` : "";
}

function bugun() {
  const kok = $("#bugun-ic");
  if (!GN || !GN.varliklar) { kok.innerHTML = `<div class="bos">Günlük özet hazırlanıyor. Toplayıcı iş günlerinde 30 dakikada bir çalışır.</div>`; return; }
  const p = PROFIL[profil] ? profil : "hepsi";
  let govde = "";
  if (p === "faiz") {
    govde = faizEkrani();
  } else if (p === "hepsi") {
    govde = `<div class="b-uclu">${["XAUUSD", "XU100", "USDTRY"].map(v => `<div class="b-mini" data-prof="${{XAUUSD: "altin", XU100: "borsa", USDTRY: "doviz"}[v]}">${hero(v, GN.varliklar[v], false)}${oylama(GN.varliklar[v])}</div>`).join("")}</div>
      ${gorusler({gorusler: [].concat(...["XAUUSD", "XU100", "USDTRY"].map(v => (GN.varliklar[v].gorusler || []).filter(g => g.beklenen != null))).sort((a, b) => Math.abs(b.beklenen) - Math.abs(a.beklenen))}, "Günün en net görüşleri")}`;
  } else {
    const v = PROFIL[p].v, d = GN.varliklar[v];
    govde = `<div class="b-izgara">${hero(v, d)}<div class="b-yan">${pusula(d, v)}${oylama(d)}${konular(d)}</div></div>
      ${p === "borsa" ? `<div class="b-izgara2">${izleme()}${hareketler()}</div>` : ""}${gorusler(d)}${derinlik(p)}`;
  }
  kok.innerHTML = `<div class="b-profil" role="tablist">${Object.entries(PROFIL).map(([k, o]) => `<button class="${k === p ? "on" : ""}" data-prof="${k}">${o.ad}</button>`).join("")}</div>
    ${yeniRapor()}${govde}${uyarilar(p)}${eposta()}`;
  const hed = [["Özet", ".b-izgara,.b-uclu,.b-hero"], ["Kurumlar ne diyor", "#b-gorus"], ["Derinlik", "#b-derin"]].filter(([, q]) => kok.querySelector(q));
  if (hed.length > 2) kok.querySelector(".b-profil").insertAdjacentHTML("afterend", `<nav class="b-atla" aria-label="Sayfa içi">${hed.map(([a, q]) => `<button data-atla="${q}">${a}</button>`).join("")}</nav>`);
}
document.addEventListener("click", e => { const b = e.target.closest("[data-atla]"); if (!b) return; const t = document.querySelector("#bugun-ic " + b.dataset.atla.split(",").join(",#bugun-ic ")); if (t) scrollTo({top: t.getBoundingClientRect().top + scrollY - (innerWidth <= 980 ? 70 : 90), behavior: "smooth"}); });

function profilSec(goster) {
  $("#profil-sec").hidden = !goster;
  document.body.classList.toggle("kilit", goster);
}

document.addEventListener("click", e => {
  const pr = e.target.closest("[data-prof]");
  if (pr && !e.target.closest("a")) { profil = pr.dataset.prof; sakla("am_profil", profil); profilSec(false); bugun(); scrollTo({top: 0, behavior: "smooth"}); return; }
  const sk = e.target.closest("[data-sek]");
  if (sk) { sekDonem = sk.dataset.sek; sakla("am_sek", sekDonem); bugun(); return; }
  const gr = e.target.closest("[data-gram]");
  if (gr) { gramGoster = gr.dataset.gram === "1"; sakla("am_gram", gramGoster); bugun(); return; }
  const g = e.target.closest(".b-gorus,.b-gv-k,button.b-uy");
  if (g) {
    if (typeof R !== "undefined" && !R.find(x => String(x.id) === g.dataset.rid)) { if (g.dataset.url) open(g.dataset.url, "_blank", "noopener"); return; }
    detay(g.dataset.rid); return;
  }
  const s = e.target.closest("[data-sil]");
  if (s) { sakla("am_izle", oku("am_izle", []).filter(x => x !== s.dataset.sil)); bugun(); return; }
  const gt = e.target.closest("[data-git]");
  if (gt) { e.preventDefault(); git(gt.dataset.git); }
});
document.addEventListener("submit", async e => {
  if (e.target.id === "izle-form") {
    e.preventDefault();
    const k = $("#izle-gir").value.trim().toLocaleUpperCase("tr");
    if (/^[A-ZÇĞİÖŞÜ0-9]{3,6}$/.test(k)) { const l = oku("am_izle", []); if (!l.includes(k)) l.push(k); sakla("am_izle", l.slice(0, 30)); bugun(); }
  }
  if (e.target.id === "mail-form") {
    e.preventDefault();
    const A = window.AM_ABONE, m = $("#mail-gir").value.trim(), sonuc = $("#mail-sonuc");
    sonuc.textContent = "Kaydediliyor…";
    try {
      const r = await fetch(A.url + "/rest/v1/finans_abone", {method: "POST", headers: {apikey: A.anahtar, Authorization: "Bearer " + A.anahtar, "Content-Type": "application/json", Prefer: "return=minimal"},
        body: JSON.stringify({eposta: m, profil: profil || "hepsi", onay: true, kaynak: location.pathname})});
      sonuc.textContent = r.ok || r.status === 409 ? "Tamam! Yarın sabah ilk özet gelecek." : "Kaydedilemedi, biraz sonra tekrar dene.";
      if (r.ok || r.status === 409) { sakla("am_abone", true); e.target.reset(); }
    } catch { sonuc.textContent = "Bağlantı hatası, tekrar dene."; }
  }
});

async function bugunYukle() {
  [GN, BG, UY] = await Promise.all([al("data/gunluk.json"), al("data/baglam.json"), al("data/uyarilar.json").catch(() => null)]);
  bugun();
  if (!profil) profilSec(true);
}
bugunYukle(); setInterval(bugunYukle, 10 * 60 * 1000);
