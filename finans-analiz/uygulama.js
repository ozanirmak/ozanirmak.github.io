"use strict";
const $ = (s, k = document) => k.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = (v, d) => v == null ? "—" : Number(v).toLocaleString("tr-TR", {minimumFractionDigits: d ?? (v < 100 ? 2 : 0), maximumFractionDigits: d ?? (v < 100 ? 2 : 0)});
const medyan = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const gun = t => (t || "").slice(0, 10);
const VARLIK = {XU100: ["BIST 100", 0], XAUUSD: ["Ons Altın ($)", 0], USDTRY: ["USD/TRY", 2]};
const AYLAR = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const gunAd = d => { if (!d) return "—"; const [y, m, g] = d.split("-"); return `${+g} ${AYLAR[+m - 1]} ${y}`; };
const TR = {"ı":"i","İ":"i","ş":"s","Ş":"s","ğ":"g","Ğ":"g","ü":"u","Ü":"u","ö":"o","Ö":"o","ç":"c","Ç":"c"};
const slug = s => String(s || "").replace(/[ıİşŞğĞüÜöÖçÇ]/g, c => TR[c]).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "diger";
const kurumLink = k => `<a class="ilink" href="kurum/${slug(k)}/">${esc(k)}</a>`;
const hisseLink = h => `<a class="ilink" href="hisse/${encodeURIComponent(h)}/">${esc(h)}</a>`;
const al = u => fetch(u + "?t=" + Date.now()).then(r => r.ok ? r.json() : null).catch(() => null);
const sonKapanis = seri => seri && seri.length ? seri[seri.length - 1][seri[0].length - 1] : null;
let FY = null, KR = null, SN = null, arsivYuklendi = false;
let R = [], META = {}, F = {tur: "", etiket: "", kurum: "", gun: 7, ara: ""}, sayfa = 60, sirala = {k: "n", y: -1};

async function yukle() {
  const v = "?t=" + Date.now();
  const [r, m, fy, kr, sn] = await Promise.all(["raporlar", "meta", "fiyatlar", "karne", "sinyaller"].map(a => al("data/" + a + ".json")));
  R = Array.isArray(r) ? r : []; META = m || {}; FY = fy; KR = kr; SN = sn; arsivYuklendi = false;
  if (F.gun === 0) await arsivYukle(true);
  $("#guncel").textContent = META.guncelleme ? "Güncelleme " + META.guncelleme.slice(11, 16) + " · " + gunAd(META.guncelleme.slice(0, 10)) : "Veri bekleniyor";
  filtreKur(); kpi(); akis(); seviyeler(); hedefler(); kurumlar(); sinyaller(); karne();
  if (typeof bugun === "function") bugun();
}

async function arsivYukle(sessiz) {
  if (arsivYuklendi) return; arsivYuklendi = true;
  const idx = await al("data/arsiv/index.json");
  if (!Array.isArray(idx) || !idx.length) return;
  const aylar = await Promise.all(idx.map(a => al(`data/arsiv/${a}.json`)));
  const m = new Map(R.map(x => [x.id, x]));
  aylar.forEach(l => (l || []).forEach(x => { if (!m.has(x.id)) m.set(x.id, x); }));
  R = [...m.values()].sort((a, b) => (b.t || "").localeCompare(a.t || ""));
  if (!sessiz) { filtreKur(); akis(); kurumlar(); }
}

function sonGun() { return R.length ? gun(R[0].t) : new Date().toISOString().slice(0, 10); }
function gunSonra(d, n) { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); }

function kpi() {
  const g = sonGun(), bugun = R.filter(r => gun(r.t) === g);
  const tonlar = bugun.filter(r => r.okundu && r.ton).map(r => r.ton);
  const ton = tonlar.length ? tonlar.reduce((a, b) => a + b, 0) / tonlar.length : 0;
  const s = seviyeTopla("XU100");
  const tonYazi = ton > .15 ? "Olumlu" : ton < -.15 ? "Temkinli" : "Nötr";
  $("#kpi").innerHTML = `
    <div class="kart"><h5>Rapor · ${gunAd(g)}</h5><div class="buyuk">${bugun.length}</div><div class="alt-y">${new Set(bugun.map(r => r.kurum)).size} kurum yayımladı</div></div>
    <div class="kart"><h5>Kurumların ortak tonu</h5><div class="buyuk" style="color:${ton > .15 ? "var(--yukari)" : ton < -.15 ? "var(--asagi)" : "var(--yazi)"}"><span style="font-family:var(--sans);letter-spacing:-.02em">${tonYazi}</span> <span style="font-size:15px;color:var(--soluk)">${ton >= 0 ? "+" : ""}${ton.toFixed(2)}</span></div><div class="tonbar"><i style="left:calc(${(ton + 1) * 50}% - 1px)"></i></div></div>
    <div class="kart"><h5>BIST 100 destek (medyan)</h5><div class="buyuk d">${fmt(s.md, 0)}</div><div class="alt-y">${s.kurumlar.length} kurumun seviyesi</div></div>
    <div class="kart"><h5>BIST 100 direnç (medyan)</h5><div class="buyuk r">${fmt(s.mr, 0)}</div><div class="alt-y">Son ${s.gunSayi} iş günü</div></div>`;
}

function filtreKur() {
  const say = k => R.reduce((m, r) => (m[k(r)] = (m[k(r)] || 0) + 1, m), {});
  const turler = Object.entries(say(r => r.tur)).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const et = {}; R.forEach(r => (r.etiketler || []).forEach(e => et[e] = (et[e] || 0) + 1));
  const cip = (id, list, key) => {
    $(id).innerHTML = [["", "Tümü"], ...list].map(([v, ad]) => `<button class="cip${F[key] == v ? " secili" : ""}" data-v="${esc(v)}">${esc(ad)}</button>`).join("");
    $(id).onclick = e => { const b = e.target.closest(".cip"); if (!b) return; F[key] = key === "gun" ? +b.dataset.v || 0 : b.dataset.v; sayfa = 60; filtreKur(); akis(); };
  };
  cip("#f-tur", turler.map(t => [t, t]), "tur");
  cip("#f-etiket", Object.keys(et).sort((a, b) => et[b] - et[a]).map(t => [t, t]), "etiket");
  $("#f-gun").innerHTML = [[1, "Bugün"], [7, "7 gün"], [30, "30 gün"], [0, "Tümü"]].map(([v, ad]) => `<button class="cip${F.gun === v ? " secili" : ""}" data-v="${v}">${ad}</button>`).join("");
  $("#f-gun").onclick = async e => { const b = e.target.closest(".cip"); if (!b) return; F.gun = +b.dataset.v; sayfa = 60; filtreKur(); akis(); if (F.gun === 0) await arsivYukle(); };
  const kurumlar = Object.entries(say(r => r.kurum)).sort((a, b) => a[0].localeCompare(b[0], "tr"));
  $("#f-kurum").innerHTML = `<option value="">Tüm kurumlar (${kurumlar.length})</option>` + kurumlar.map(([k, n]) => `<option value="${esc(k)}"${F.kurum === k ? " selected" : ""}>${esc(k)} · ${n}</option>`).join("");
}

function suz() {
  const sinir = F.gun ? gunSonra(sonGun(), F.gun - 1) : "";
  const q = F.ara.toLocaleLowerCase("tr");
  return R.filter(r => (!F.tur || r.tur === F.tur) && (!F.kurum || r.kurum === F.kurum) &&
    (!F.etiket || (r.etiketler || []).includes(F.etiket)) && (!sinir || gun(r.t) >= sinir) &&
    (!q || (r.baslik + " " + r.kurum + " " + (r.hedefler || []).map(h => h.hisse).join(" ")).toLocaleLowerCase("tr").includes(q)));
}

function tonMini(t) {
  const w = Math.abs(t) * 50, c = t > 0 ? "var(--yukari)" : "var(--asagi)";
  return `<span class="tonmini" title="Ton ${t}"><i style="${t >= 0 ? "left:50%" : `left:${50 - w}%`};width:${w}%;background:${c}"></i></span>`;
}

function hisseSeviye(hs) {
  const l = Object.entries(hs || {}); if (!l.length) return "";
  const sat = l.slice(0, 12).map(([k, v]) => `<tr><td class="kod">${hisseLink(k)}</td><td class="n d">${(v.destek || []).map(x => fmt(x, 2)).join(" / ") || "—"}</td><td class="n r">${(v.direnc || []).map(x => fmt(x, 2)).join(" / ") || "—"}</td><td class="n">${fmt(v.kapanis, 2)}</td></tr>`).join("");
  return `<details class="hs"><summary>${l.length} hisse için destek/direnç${l.length > 12 ? " · ilk 12" : ""}</summary><div class="tablo-sar"><table class="tablo mini"><thead><tr><th>Hisse</th><th class="n">Destek</th><th class="n">Direnç</th><th class="n">Kapanış</th></tr></thead><tbody>${sat}</tbody></table></div></details>`;
}

function kartHtml(r) {
  const olc = [];
  for (const [k, v] of Object.entries(r.seviyeler || {})) {
    const [ad, d] = VARLIK[k] || [k, 0];
    olc.push(`<span class="olcu"><span class="ad">${ad}</span>${v.destek ? `<span class="mono d">D ${v.destek.map(x => fmt(x, d)).join(" / ")}</span>` : ""}${v.direnc ? `<span class="mono r">R ${v.direnc.map(x => fmt(x, d)).join(" / ")}</span>` : ""}</span>`);
  }
  (r.hedefler || []).slice(0, 6).forEach(h => olc.push(`<span class="olcu"><span class="mono" style="font-weight:600">${hisseLink(h.hisse)}</span><span class="mono">${fmt(h.hedef, 2)} TL</span>${h.tavsiye ? `<span class="tav ${h.tavsiye}">${h.tavsiye}</span>` : ""}</span>`));
  const o = r.odak;
  return `<article class="rapor tikla" data-id="${esc(r.id)}" tabindex="0" role="button" aria-label="${esc(r.baslik)} ayrıntısı">
    <div class="zaman">${(r.t || "").slice(11, 16)}</div>
    <div><div class="kurumad">${kurumLink(r.kurum)}</div><h3>${esc(r.baslik)}</h3>${odakRozet(o)}${o && o.aciklama ? `<p class="aciklama">${esc(kisa(o.aciklama))}</p>` : ""}${r.ozet ? `<p class="ozet">${esc(r.ozet)}</p>` : ""}
      <div class="etiketler"><span class="etk tur">${esc(r.tur)}</span>${(r.etiketler || []).map(e => `<span class="etk">${esc(e)}</span>`).join("")}${r.okundu ? "" : `<span class="etk" title="PDF okunamadı veya ek yok">yalnızca bağlantı</span>`}</div>
      ${olc.length ? `<div class="veri">${olc.join("")}</div>` : ""}${hisseSeviye(r.hisse_seviye)}</div>
    <div class="sag">${r.okundu ? tonMini(r.ton || 0) : "<span></span>"}<a class="git" href="${esc(r.dosya || r.url)}" target="_blank" rel="noopener">Orijinal rapor ↗</a></div>
  </article>`;
}

function akis() {
  const l = suz();
  if (!R.length) { $("#liste").innerHTML = `<div class="bos">Veri birikiyor. Toplayıcı iş günlerinde 30 dakikada bir çalışır.</div>`; return; }
  if (!l.length) { $("#liste").innerHTML = `<div class="bos">Bu filtrelerle rapor yok.</div>`; return; }
  let html = "", son = "";
  l.slice(0, sayfa).forEach(r => { const g = gun(r.t); if (g !== son) { son = g; html += `<div class="gun-bas"><b>${gunAd(g)}</b><span>${l.filter(x => gun(x.t) === g).length} rapor</span></div>`; } html += kartHtml(r); });
  if (l.length > sayfa) html += `<button class="daha" id="daha">Daha fazla göster (${l.length - sayfa})</button>`;
  $("#liste").innerHTML = html;
  const d = $("#daha"); if (d) d.onclick = () => { sayfa += 60; akis(); };
}

function seviyeTopla(k) {
  const gunler = [...new Set(R.filter(r => r.seviyeler && r.seviyeler[k]).map(r => gun(r.t)))].slice(0, 3);
  const enSon = {};
  R.filter(r => gunler.includes(gun(r.t)) && r.seviyeler && r.seviyeler[k]).forEach(r => { if (!enSon[r.kurum]) enSon[r.kurum] = {...r.seviyeler[k], t: r.t, url: r.dosya || r.url}; });
  let kurumlar = Object.entries(enSon);
  const ham = medyan(kurumlar.flatMap(([, v]) => [...(v.destek || []), ...(v.direnc || [])]));
  if (ham) kurumlar = kurumlar.map(([k, v]) => [k, {...v, destek: (v.destek || []).filter(x => Math.abs(x - ham) <= ham * .12), direnc: (v.direnc || []).filter(x => Math.abs(x - ham) <= ham * .12)}]).filter(([, v]) => v.destek.length || v.direnc.length);
  const D = kurumlar.flatMap(([, v]) => v.destek || []), Rr = kurumlar.flatMap(([, v]) => v.direnc || []);
  return {kurumlar, md: medyan(D), mr: medyan(Rr), gunSayi: gunler.length || 0};
}

function seviyeGrafik(kurumlar, d, kap) {
  const hepsi = kurumlar.flatMap(([, v]) => [...(v.destek || []), ...(v.direnc || [])]);
  const ort = medyan(hepsi); if (kap != null && ort && Math.abs(kap - ort) <= ort * .2) hepsi.push(kap); else kap = null;
  let lo = Math.min(...hepsi), hi = Math.max(...hepsi); const pad = (hi - lo) * .08 || hi * .01; lo -= pad; hi += pad;
  const W = ekranW(), L = W < 600 ? 112 : 170, Rm = 20, sat = 28, H = kurumlar.length * sat + 36, x = v => L + (v - lo) / (hi - lo) * (W - L - Rm);
  let g = "";
  const nT = W < 600 ? 3 : 5; for (let i = 0; i <= nT; i++) { const v = lo + (hi - lo) * i / nT, xx = x(v); g += `<line x1="${xx}" x2="${xx}" y1="6" y2="${H - 24}" stroke="rgba(255,255,255,.06)"/><text x="${xx}" y="${H - 8}" text-anchor="middle">${fmt(v, d)}</text>`; }
  kurumlar.forEach(([k, v], i) => {
    const y = 20 + i * sat, ds = v.destek || [], rs = v.direnc || [];
    g += `<text x="${L - 12}" y="${y + 4}" text-anchor="end" style="fill:#C9CDD8;font-family:Inter">${esc(k.length > (W < 600 ? 15 : 22) ? k.slice(0, W < 600 ? 14 : 21) + "…" : k)}</text>`;
    if (ds.length && rs.length) g += `<line x1="${x(Math.max(...ds))}" x2="${x(Math.min(...rs))}" y1="${y}" y2="${y}" stroke="rgba(255,255,255,.14)" stroke-width="2"/>`;
    ds.forEach(t => g += `<circle cx="${x(t)}" cy="${y}" r="5" fill="#22C38E"><title>${esc(k)} destek ${fmt(t, d)}</title></circle>`);
    rs.forEach(t => g += `<circle cx="${x(t)}" cy="${y}" r="5" fill="#F23645"><title>${esc(k)} direnç ${fmt(t, d)}</title></circle>`);
  });
  if (kap != null) g += `<line x1="${x(kap)}" x2="${x(kap)}" y1="4" y2="${H - 24}" stroke="#FFA028" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${x(kap)}" y="${H - 24}" dy="-4" dx="${x(kap) > W - 170 ? -6 : 6}" text-anchor="${x(kap) > W - 170 ? "end" : "start"}" style="fill:#FFA028">Son kapanış ${fmt(kap, d)}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img">${g}</svg>`;
}

function seviyeler() {
  let html = "";
  for (const [k, [ad, d]] of Object.entries(VARLIK)) {
    const s = seviyeTopla(k);
    if (!s.kurumlar.length) continue;
    s.kurumlar.sort((a, b) => (medyan(a[1].destek || a[1].direnc) - medyan(b[1].destek || b[1].direnc)));
    html += `<div class="panel"><div class="panel-bas"><h2>${ad} · kurumların destek ve direnç seviyeleri</h2><span class="not">Son ${s.gunSayi} iş günü · kurum başına en güncel rapor</span></div>
      <div class="sev-izgara"><div><h6>Medyan destek</h6><div class="buyuk d">${fmt(s.md, d)}</div></div><div><h6>Medyan direnç</h6><div class="buyuk r">${fmt(s.mr, d)}</div></div><div><h6>Görüş bildiren kurum</h6><div class="buyuk">${s.kurumlar.length}</div></div></div>
      <div class="grafik">${seviyeGrafik(s.kurumlar, d, FY ? sonKapanis(FY[k]) : null)}</div></div>`;
  }
  const sk = SN && SN.seviye_konsensus || [];
  if (sk.length) html += `<div class="panel"><div class="panel-bas"><h2>Hisse bazlı teknik seviye konsensüsü</h2><input id="sk-ara" class="mini-ara" type="search" placeholder="Hisse ara"></div><div class="tablo-sar" style="max-height:560px"><table class="tablo"><thead><tr><th>Hisse</th><th class="n">Kurum</th><th class="n">Ort. destek</th><th class="n">Ort. direnç</th><th class="n">Son fiyat</th></tr></thead><tbody id="sk-govde"></tbody></table></div></div>`;
  $("#seviyeler").innerHTML = html || `<div class="bos">Henüz destek/direnç seviyesi içeren rapor işlenmedi.</div>`;
  if (sk.length) {
    const ciz = q => $("#sk-govde").innerHTML = sk.filter(x => !q || x.hisse.includes(q)).sort((a, b) => b.kurum - a.kurum || a.hisse.localeCompare(b.hisse)).slice(0, 400).map(x => `<tr><td class="kod">${hisseLink(x.hisse)}</td><td class="n">${x.kurum}</td><td class="n d">${fmt(x.destek, 2)}</td><td class="n r">${fmt(x.direnc, 2)}</td><td class="n">${fmt(FY && FY.hisse ? sonKapanis(FY.hisse[x.hisse]) : null, 2)}</td></tr>`).join("");
    ciz(""); $("#sk-ara").oninput = e => ciz(e.target.value.trim().toLocaleUpperCase("tr"));
  }
}

function hedefler() {
  const sinir = gunSonra(sonGun(), 90), m = {};
  R.filter(r => gun(r.t) >= sinir).forEach(r => (r.hedefler || []).forEach(h => {
    const o = m[h.hisse] ||= {}; if (!o[r.kurum]) o[r.kurum] = {...h, t: r.t, url: r.dosya || r.url};
  }));
  let sat = Object.entries(m).map(([kod, o]) => {
    const l = Object.entries(o), v = l.map(([, h]) => h.hedef), c = t => l.filter(([, h]) => h.tavsiye === t).length;
    const fiyat = FY && FY.hisse ? sonKapanis(FY.hisse[kod]) : null, ortH = v.reduce((a, b) => a + b, 0) / v.length;
    return {kod, l, n: l.length, ort: ortH, fiyat, pot: fiyat ? (ortH / fiyat - 1) * 100 : null, min: Math.min(...v), max: Math.max(...v), al: c("AL"), tut: c("TUT"), sat: c("SAT"), son: l.map(([, h]) => h.t).sort().pop()};
  });
  sat.sort((a, b) => ((a[sirala.k] ?? -1e9) > (b[sirala.k] ?? -1e9) ? 1 : -1) * sirala.y);
  if (!sat.length) { $("#hedef-tablo").innerHTML = `<tr><td><div class="bos">Henüz hedef fiyat içeren rapor işlenmedi.</div></td></tr>`; return; }
  const th = (k, ad, n) => `<th data-k="${k}" class="${n ? "n" : ""}">${ad}${sirala.k === k ? (sirala.y > 0 ? " ↑" : " ↓") : ""}</th>`;
  $("#hedef-tablo").innerHTML = `<thead><tr>${th("kod", "Hisse")}${th("n", "Kurum", 1)}${th("ort", "Ort. hedef (TL)", 1)}${th("min", "En düşük", 1)}${th("max", "En yüksek", 1)}${th("fiyat", "Son fiyat", 1)}${th("pot", "Potansiyel", 1)}<th>Al · Tut · Sat</th>${th("son", "Son güncelleme", 1)}</tr></thead><tbody>` +
    sat.map(s => { const t = s.al + s.tut + s.sat || 1; return `<tr data-kod="${s.kod}"><td class="kod">${hisseLink(s.kod)}</td><td class="n">${s.n}</td><td class="n">${fmt(s.ort, 2)}</td><td class="n">${fmt(s.min, 2)}</td><td class="n">${fmt(s.max, 2)}</td><td class="n">${fmt(s.fiyat, 2)}</td><td class="n ${s.pot == null ? "" : s.pot >= 0 ? "d" : "r"}">${s.pot == null ? "—" : (s.pot >= 0 ? "+" : "") + fmt(s.pot, 1) + "%"}</td><td><span class="dag"><i style="width:${s.al / t * 100}%"></i><i style="width:${s.tut / t * 100}%"></i><i style="width:${s.sat / t * 100}%"></i></span></td><td class="n">${gunAd(gun(s.son))}</td></tr>`; }).join("") + "</tbody>";
  $("#hedef-tablo").onclick = e => {
    if (e.target.closest("a")) return;
    const h = e.target.closest("th"); if (h) { const k = h.dataset.k; if (!k) return; sirala = {k, y: sirala.k === k ? -sirala.y : -1}; hedefler(); return; }
    const tr = e.target.closest("tr[data-kod]"); if (!tr) return;
    if (tr.nextElementSibling && tr.nextElementSibling.classList.contains("alt-satir")) { tr.nextElementSibling.remove(); return; }
    const s = sat.find(x => x.kod === tr.dataset.kod);
    tr.insertAdjacentHTML("afterend", `<tr class="alt-satir"><td colspan="9">${s.l.map(([k, h]) => `<a class="olcu" style="display:inline-flex;margin:3px" href="${esc(h.url)}" target="_blank" rel="noopener"><span class="ad">${esc(k)}</span><span class="mono">${fmt(h.hedef, 2)} TL</span>${h.tavsiye ? `<span class="tav ${h.tavsiye}">${h.tavsiye}</span>` : ""}<span class="ad">${gunAd(gun(h.t))}</span></a>`).join("")}</td></tr>`);
  };
}

function kurumlar() {
  const sinir = gunSonra(sonGun(), 29), m = {};
  R.forEach(r => { const o = m[r.kurum] ||= {n: 0, n30: 0, son: r.t, ton: [], tur: {}}; o.n++; if (gun(r.t) >= sinir) o.n30++; if (r.okundu && r.ton) o.ton.push(r.ton); o.tur[r.tur] = (o.tur[r.tur] || 0) + 1; });
  const l = Object.entries(m).sort((a, b) => b[1].n30 - a[1].n30 || b[1].n - a[1].n);
  $("#kurumlar").innerHTML = l.length ? l.map(([k, o]) => { const t = o.ton.length ? o.ton.reduce((a, b) => a + b, 0) / o.ton.length : 0, tur = Object.entries(o.tur).sort((a, b) => b[1] - a[1])[0][0];
    return `<div class="kurumk" data-k="${esc(k)}"><h3>${esc(k)} <a class="ilink kucuk" href="kurum/${slug(k)}/" title="Kurum sayfası">↗</a></h3><div class="satir"><span>Son 30 gün</span><b>${o.n30} rapor</b></div><div class="satir"><span>En sık tür</span><b style="font-family:Inter">${esc(tur)}</b></div><div class="satir"><span>Ortalama ton</span>${tonMini(+t.toFixed(2))}</div><div class="satir"><span>Son rapor</span><b>${gunAd(gun(o.son))}</b></div></div>`; }).join("") : `<div class="bos">Veri birikiyor.</div>`;
  $("#kurumlar").onclick = e => { if (e.target.closest("a")) return; const k = e.target.closest(".kurumk"); if (!k) return; F = {tur: "", etiket: "", kurum: k.dataset.k, gun: 0, ara: ""}; filtreKur(); akis(); git("akis"); arsivYukle(); };
}

const bos = m => `<div class="bos">${m}</div>`;

function tonGrafik(seri, xu) {
  const W = ekranW(), H = W < 600 ? 240 : 260, L = 44, Rm = 60, T = 14, B = 30, n = seri.length;
  const x = i => L + (n < 2 ? (W - L - Rm) / 2 : i * (W - L - Rm) / (n - 1)), y1 = v => T + (1 - (v + 1) / 2) * (H - T - B);
  const kap = new Map((xu || []).map(r => [r[0], r[r.length - 1]]));
  const xs = seri.map(s => kap.get(s[0])).filter(v => v != null);
  let lo = Math.min(...xs), hi = Math.max(...xs); const pd = (hi - lo) * .1 || hi * .01; lo -= pd; hi += pd;
  const y2 = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let g = "";
  [-1, -.5, 0, .5, 1].forEach(v => g += `<line x1="${L}" x2="${W - Rm}" y1="${y1(v)}" y2="${y1(v)}" stroke="${v === 0 ? "rgba(255,255,255,.16)" : "rgba(255,255,255,.05)"}"/><text x="${L - 8}" y="${y1(v) + 4}" text-anchor="end">${v > 0 ? "+" : ""}${v}</text>`);
  const adim = Math.max(1, Math.ceil(n / (W < 600 ? 4 : 6)));
  seri.forEach((s, i) => { if (i % adim === 0 || i === n - 1) g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${s[0].slice(8, 10)}.${s[0].slice(5, 7)}</text>`; });
  if (xs.length >= 2) {
    const p = seri.map((s, i) => kap.has(s[0]) ? [x(i), y2(kap.get(s[0]))] : null).filter(Boolean);
    g += `<polyline fill="none" stroke="#5B8CFF" stroke-width="1.6" stroke-opacity=".75" points="${p.map(q => q.join(",")).join(" ")}"/>`;
    [lo + (hi - lo) * .1, (lo + hi) / 2, hi - (hi - lo) * .1].forEach(v => g += `<text x="${W - Rm + 8}" y="${y2(v) + 4}" style="fill:#5B8CFF">${fmt(v, 0)}</text>`);
  }
  const pts = seri.map((s, i) => `${x(i)},${y1(s[1])}`).join(" ");
  g += `<polygon fill="rgba(255,160,40,.10)" points="${x(0)},${y1(0)} ${pts} ${x(n - 1)},${y1(0)}"/><polyline fill="none" stroke="#FFA028" stroke-width="2.2" points="${pts}"/>`;
  seri.forEach((s, i) => g += `<circle cx="${x(i)}" cy="${y1(s[1])}" r="3" fill="#FFA028"><title>${gunAd(s[0])}: ton ${s[1]} (${s[2]} rapor)</title></circle>`);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Ton endeksi ve BIST 100">${g}</svg>`;
}

function sinyaller() {
  const el = $("#sinyal-icerik");
  if (!SN) { el.innerHTML = bos("Sinyal verisi birikiyor. Raporlar ve fiyatlar toplandıkça bu bölüm dolacak."); return; }
  let html = "";
  const ay = SN.ayrisma || [];
  if (ay.length) html += `<div class="panel"><div class="panel-bas"><h2>Ayrışma uyarıları</h2><span class="not">Kurum tonu ile fiyat hareketi ters yönde</span></div><div class="uyarilar">${ay.map(a => `<div class="uyari"><span class="etk tur">${esc((VARLIK[a.varlik] || [a.varlik])[0])}</span><span>${esc(a.mesaj)}</span><span class="mono soluk-y">${gunAd(gun(a.t))}</span></div>`).join("")}</div></div>`;
  const ts = (SN.ton_seri || []).slice(-60);
  html += `<div class="panel"><div class="panel-bas"><h2>Ton endeksi</h2><span class="not"><span class="lej amber"></span>Kurumların ortak tonu (−1…+1) <span class="lej mavi"></span>BIST 100 kapanış</span></div>${ts.length ? `<div class="grafik">${tonGrafik(ts, FY && FY.XU100)}</div>` : bos("Ton serisi birikiyor.")}</div>`;
  const rv = (SN.revizyonlar || []).slice().sort((a, b) => (b.t || "").localeCompare(a.t || ""));
  html += `<div class="panel"><div class="panel-bas"><h2>Hedef fiyat revizyonları</h2><span class="not">Aynı kurumun aynı hisse için önceki hedefine göre değişim</span></div>${rv.length ? `<div class="tablo-sar"><table class="tablo"><thead><tr><th>Hisse</th><th>Kurum</th><th class="n">Eski</th><th class="n">Yeni</th><th class="n">Değişim</th><th class="n">Tarih</th><th></th></tr></thead><tbody>${rv.slice(0, 80).map(r => `<tr><td class="kod">${hisseLink(r.hisse)}</td><td>${kurumLink(r.kurum)}</td><td class="n">${fmt(r.eski, 2)}</td><td class="n">${fmt(r.yeni, 2)}</td><td class="n ${r.degisim >= 0 ? "d" : "r"}">${r.degisim >= 0 ? "▲ +" : "▼ "}${fmt(r.degisim, 1)}%</td><td class="n">${gunAd(gun(r.t))}</td><td>${r.url ? `<a class="git" href="${esc(r.url)}" target="_blank" rel="noopener">Rapor ↗</a>` : ""}</td></tr>`).join("")}</tbody></table></div>` : `<p class="kisa-bos">Henüz revizyon yok. Aynı kurum aynı hisse için yeni hedef verdiğinde burada görünür.</p>`}</div>`;
  const ks = (SN.konsensus || []).filter(k => k.potansiyel != null).sort((a, b) => b.potansiyel - a.potansiyel).slice(0, 15);
  if (ks.length) html += `<div class="panel"><div class="panel-bas"><h2>Konsensüs potansiyeli</h2><span class="not">Ortalama hedef / son kapanış</span></div><div class="tablo-sar"><table class="tablo"><thead><tr><th>Hisse</th><th class="n">Kurum</th><th class="n">Ort. hedef</th><th class="n">Son fiyat</th><th class="n">Potansiyel</th></tr></thead><tbody>${ks.map(k => `<tr><td class="kod">${hisseLink(k.hisse)}</td><td class="n">${k.kurum}</td><td class="n">${fmt(k.ort, 2)}</td><td class="n">${fmt(k.son_fiyat, 2)}</td><td class="n ${k.potansiyel >= 0 ? "d" : "r"}">${k.potansiyel >= 0 ? "+" : ""}${fmt(k.potansiyel, 1)}%</td></tr>`).join("")}</tbody></table></div></div>`;
  el.innerHTML = html;
}

const GUVEN = v => v == null ? ["—", "g0"] : v >= 80 ? ["g5", "Güvenilir"] : v >= 60 ? ["g4", "Olumlu"] : v > 40 ? ["g3", "Belirsiz"] : v > 20 ? ["g2", "Zayıf"] : ["g1", "Güvenilmez"];
const ip = t => `<span class="ipucu" tabindex="0" role="button" aria-label="Açıklama" data-ip="${esc(t)}">?</span>`;
function guvenRozet(v) {
  if (v == null) return `<span class="soluk-y">—</span>`;
  const [c, ad] = GUVEN(v);
  return `<span class="guven ${c}" title="${ad}"><i style="width:${v}%"></i><b>%${v}</b></span>`;
}
const KANIT = {guclu: ["Anlamlı üstünlük", "kn-g"], zayif: ["Zayıf sinyal", "kn-z"], belirsiz: ["Kıyastan ayrışmıyor", "kn-b"], yetersiz: ["Örneklem yetersiz", "kn-y"]};
let karneGrup = "tum";
const GRUP_AD = {tum: "Tüm piyasalar", altin: "Altın", borsa: "Borsa", doviz: "Döviz"};
function grupGor(l) {
  if (karneGrup === "tum") return l;
  return l.map(([k, o]) => { const g = (o.gruplar || {})[karneGrup]; return g ? [k, {...o, toplam: g, guven: g.guven, kanit: g.kanit}] : null; }).filter(Boolean);
}
const takipMetin = t => t && t.n >= 5 ? `Görüşlerine göre işlem yapsaydın <b class="${t.kurum >= 0 ? "d" : "r"}">${t.kurum >= 0 ? "+" : ""}%${fmt(t.kurum, 1)}</b>, sadece tutsaydın <b class="${t.tut >= 0 ? "d" : "r"}">${t.tut >= 0 ? "+" : ""}%${fmt(t.tut, 1)}</b> (${t.n} görüş)` : "";
let karneGor = (() => { try { return localStorage.getItem("am_karne") || "basit"; } catch (e) { return "basit"; } })();
function karneBasit(l) {
  const n = o => (o.toplam || {}).n || 0;
  const hukum = o => n(o) < 20 ? ["Henüz erken", "h0"] : o.guven >= 80 ? ["Güvenilir", "h5"] : o.guven >= 60 ? ["Ortalamanın üstünde", "h4"] : o.guven > 40 ? ["Ortalama", "h3"] : o.guven > 20 ? ["Ortalamanın altında", "h2"] : ["Pek tutmuyor", "h1"];
  const yildiz = o => n(o) < 20 ? 0 : Math.max(1, Math.min(5, Math.round(o.guven / 20)));
  const yeter = l.filter(([, o]) => n(o) >= 20).sort((a, b) => b[1].guven - a[1].guven), erken = l.filter(([, o]) => n(o) < 20 && n(o) > 0);
  const kart = ([k, o], i) => { const t = o.toplam, [h, c] = hukum(o), on = Math.round(t.oran * 10), sn = Math.round(t.sans * 10), y = yildiz(o);
    return `<div class="bk ${c}"><span class="bk-sira">${i + 1}</span><div class="bk-ic"><div class="bk-ust">${kurumLink(k)}<span class="bk-hukum">${h}</span></div>
      <div class="bk-yildiz" aria-label="5 üzerinden ${y} yıldız">${"★".repeat(y)}<i>${"★".repeat(5 - y)}</i></div>
      <p>Tahminlerinin <b>10'da ${on}'${["ı","i","si","ü","ü","i","sı","si","i","u","u"][on]}</b> tuttu. Hiçbir bilgisi olmayan biri 10'da ${sn} tuttururdu.</p>
      <div class="bk-bar"><i style="width:${t.oran * 100}%"></i><b style="left:${t.sans * 100}%" title="Bilgisiz tahmin"></b></div><small>${t.n} tahmin ölçüldü</small>
      ${o.yakinlik ? `<p class="bk-ek">◎ ${karneGrup !== "tum" ? "Tüm piyasalarda, v" : "V"}erdiği seviyeler, fiyatın döndüğü noktaya ortalama <b>%${fmt(o.yakinlik.medyan, 1)}</b> uzaklıkta.</p>` : ""}
      ${takipMetin(o.takip) ? `<p class="bk-ek">⇄ ${karneGrup !== "tum" ? "Tüm piyasalarda: " : ""}${takipMetin(o.takip)}.</p>` : ""}</div></div>`; };
  return `<div class="panel bk-panel"><div class="panel-bas"><h2>Kimi dinlemeli?</h2><span class="not">Tahminleri en çok tutan kurumlar üstte</span></div>
    <p class="karne-ozet">Her kurumun geçmiş tahminleri sonradan gerçekleşen fiyatla karşılaştırıldı. Çubuk kurumun tutturma oranı, beyaz çizgi hiçbir bilgisi olmayan birinin tutturacağı oran: çubuk çizgiyi ne kadar geçerse kurum o kadar işe yarıyor.</p>
    <div class="bk-liste">${yeter.map(kart).join("") || `<p class="kisa-bos">Henüz yeterli tahmini ölçülen kurum yok.</p>`}</div>
    ${erken.length ? `<details class="bk-erken"><summary>Henüz yeterli tahmini olmayan ${erken.length} kurum</summary><p>${erken.map(([k, o]) => `${kurumLink(k)} <span class="not">(${n(o)} tahmin)</span>`).join(" · ")}</p></details>` : ""}</div>`;
}
function karne() {
  const el = $("#karne-icerik");
  const ana = el;
  let l = KR && KR.kurumlar ? Object.entries(KR.kurumlar) : [];
  if (!l.length) { el.innerHTML = bos("Kurum karnesi için tahmin ve gerçekleşen fiyat birikiyor."); return; }
  const n = o => (o.toplam || {}).n || 0;
  l = grupGor(l);
  l.sort((a, b) => (n(b[1]) >= 20) - (n(a[1]) >= 20) || (b[1].guven ?? -1) - (a[1].guven ?? -1) || n(b[1]) - n(a[1]));
  const cip = `<div class="grup-sec">${Object.entries(GRUP_AD).map(([g, a]) => `<button class="${g === karneGrup ? "on" : ""}" data-kgr="${g}">${a}</button>`).join("")}</div>`;
  const sec = cip + `<div class="gor-sec" role="tablist"><button class="${karneGor === "basit" ? "on" : ""}" data-kg="basit">Basit görünüm</button><button class="${karneGor === "detay" ? "on" : ""}" data-kg="detay">Detaylı görünüm</button></div>`;
  if (karneGor === "basit") {
    el.innerHTML = sec + karneBasit(l);
    el.querySelector(".gor-sec").onclick = karneGorSec; el.querySelector(".grup-sec").onclick = karneGrupSec;
    return;
  }
  const top = l.reduce((t, [, o]) => t + n(o), 0), guclu = l.filter(([, o]) => o.kanit === "guclu").length;
  const hucre = o => !o || !o.n ? `<span class="soluk-y">—</span>` : `<b class="${o.fark > 0 ? "d" : o.fark < 0 ? "r" : ""}">%${fmt(o.oran * 100, 0)}</b> <span class="not">kıyas %${fmt(o.sans * 100, 0)} · ${o.n}</span>`;
  const aralik = t => { if (!t) return ""; const x = v => Math.max(0, Math.min(100, 50 + v * 100)); return `<span class="ci" title="Kıyas oranına göre isabet farkı, %95 güven aralığı: ${fmt(t.fark_alt * 100, 0)} ile ${fmt(t.fark_ust * 100, 0)} puan"><i style="left:${x(t.fark_alt)}%;width:${x(t.fark_ust) - x(t.fark_alt)}%"></i><b style="left:${x(t.fark)}%"></b></span>`; };
  el.innerHTML = sec + `<div class="panel"><div class="panel-bas"><h2>Kurum karnesi</h2><span class="not">${KR.guncelleme ? "Güncelleme " + esc(KR.guncelleme.slice(0, 16).replace("T", " ")) : ""}</span></div>
    <p class="karne-ozet">${top} tahmin gerçekleşen fiyatla ölçüldü. <b>Güvenilirlik</b>, kurumun isabetinin kıyas oranını (bilgisiz bir tahminin beklenen isabeti) tutarlı biçimde aştığına dair kanıtın gücüdür: %50 belirsiz, %80 üstü güvenilir, %20 altı kıyasın altında. Gözlem arttıkça kesinleşir. ${guclu ? `<b>${guclu} kurumda</b> fark istatistiksel olarak güçlü.` : "henüz hiçbir kurumun farkı istatistiksel olarak kanıtlanmadı; gözlem biriktikçe kesinleşecek."}</p>
    ${KR.yontem ? `<details class="yontem"><summary>Güvenilirlik nasıl hesaplanıyor ve nasıl test edildi?</summary><p>${esc(KR.yontem)}</p></details>` : ""}
    <div class="tablo-sar"><table class="tablo karne"><thead><tr><th>#</th><th>Kurum${ip("Raporu yayımlayan banka ya da aracı kurum. Yanındaki etiket sonucun istatistiksel olarak ne kadar kesin olduğunu söyler; birden fazla yıl varsa satıra dokununca yıllara göre kırılım açılır.")}</th>
      <th class="n">Güvenilirlik${ip("Kurumun tahminlerinin kıyas oranını tutarlı biçimde aştığına dair kanıtın gücü. %50 belirsiz, %80 ve üstü güvenilir, %20 ve altı kıyasın altında. Gözlem sayısı ve aynı anda çok kurum test edilmesi hesaba katılır; az gözlemde %50'ye yakın kalır.")}</th>
      <th>Kıyasa göre fark${ip("Kurumun isabeti ile kıyas oranı arasındaki fark. Turuncu nokta ölçülen fark, gri çizgi %95 güven aralığı. Ortadaki çizginin sağı kıyastan iyi, solu kötü. Aralık ortayı kesiyorsa fark henüz kesin değil.")}</th>
      <th class="n">Seviye isabeti${ip("Raporda verilen en yakın destek ya da direnç, sonraki 5 işlem gününde fiyat oraya geldiğinde tuttu mu (kapanış %1'den fazla delmedi mi). Yanındaki 'kıyas', aynı uzaklıktaki rastgele seviyelerin geçmişte tutma oranı; sonundaki sayı test edilen seviye adedi.")}</th>
      <th class="n">Ertesi gün yön${ip("Raporun yukarı ya da aşağı görüşü, ertesi iş günü kapanışında doğru çıktı mı. 'Kıyas', varlığın geçmişte o yönde kapanma oranı; örneğin altın çoğu gün yükseldiyse 'yukarı' demek tek başına başarı sayılmaz.")}</th>
      <th class="n">Hedef alfa (20 gün)${ip("Hedef fiyat ya da al/sat tavsiyesi verilen hisse, 20 iş gününde BIST 100'den ne kadar iyi (+) ya da kötü (−) gitti; tavsiye yönüne göre puan. Yanında hedef sayısı ve t değeri: t 2'nin üstündeyse fark tesadüf olmaktan uzak.")}</th>
      <th class="n">Yakınlık${ip("Destek ya da direnç test edildiğinde, fiyatın döndüğü en uç noktanın verilen seviyeye medyan uzaklığı. Küçük olan daha isabetli: %0,5, seviyenin neredeyse tam dönüş noktasına konduğunu gösterir.")}</th>
      <th class="n">Takip etseydin${ip("Kurumun ertesi gün yön görüşlerine göre alıp satsaydın toplam getirin, karşısında aynı günlerde varlığı sadece elinde tutsaydın getirin. İşlem maliyeti hariç, günlük getirilerin basit toplamı.")}</th>
      <th class="n">Gözlem${ip("Ölçülebilen tahmin sayısı / kurumun toplam rapor sayısı. Her rapor ölçülemez: fiyat henüz oluşmadıysa ya da raporda sayısal tahmin yoksa sayılmaz. 20 gözlemin altı 'örneklem yetersiz'.")}</th></tr></thead><tbody>
    ${l.map(([k, o], i) => { const t = o.toplam, h = o.hedef, [ka, kc] = KANIT[o.kanit] || KANIT.yetersiz;
      return `<tr data-k="${esc(k)}" class="${o.yillar && Object.keys(o.yillar).length > 1 ? "acilir" : ""}"><td class="n soluk-y">${i + 1}</td><td>${kurumLink(k)} <span class="kn ${t && t.fark < 0 && (o.kanit === "guclu" || o.kanit === "zayif") ? "kn-r" : kc}">${t && t.fark < 0 && o.kanit === "guclu" ? "Anlamlı zayıflık" : t && t.fark < 0 && o.kanit === "zayif" ? "Zayıf olumsuz sinyal" : ka}</span>${o.tutarli === false ? ` <span class="kn kn-y" title="Gözlemlerin ilk ve ikinci yarısında sonuç ters">tutarsız</span>` : ""}</td>
        <td class="n">${guvenRozet(o.guven)}</td><td>${aralik(t)}</td>
        <td class="n">${hucre(o.seviye)}</td><td class="n">${hucre(o.yon)}</td>
        <td class="n">${h && h.n ? `<b class="${h.ort_alfa >= 0 ? "d" : "r"}">${h.ort_alfa >= 0 ? "+" : ""}${fmt(h.ort_alfa, 1)} puan</b> <span class="not">${h.n}${h.t != null ? " · t " + fmt(h.t, 1) : ""}</span>` : `<span class="soluk-y">—</span>`}</td>
        <td class="n">${o.yakinlik ? `%${fmt(o.yakinlik.medyan, 2)} <span class="not">${o.yakinlik.n}</span>` : `<span class="soluk-y">—</span>`}</td>
        <td class="n">${o.takip && o.takip.n >= 5 ? `<b class="${o.takip.kurum >= 0 ? "d" : "r"}">${o.takip.kurum >= 0 ? "+" : ""}%${fmt(o.takip.kurum, 1)}</b> <span class="not">tut ${o.takip.tut >= 0 ? "+" : ""}%${fmt(o.takip.tut, 1)}</span>` : `<span class="soluk-y">—</span>`}</td>
        <td class="n">${n(o)}<span class="not"> / ${o.rapor ?? "—"} rapor</span></td></tr>`; }).join("")}
    </tbody></table></div></div>`;
  el.querySelector(".gor-sec").onclick = karneGorSec; el.querySelector(".grup-sec").onclick = karneGrupSec;
  el.querySelector("table.karne").onclick = e => {
    if (e.target.closest("a")) return;
    const tr = e.target.closest("tr.acilir"); if (!tr) return;
    if (tr.nextElementSibling && tr.nextElementSibling.classList.contains("alt-satir")) { tr.nextElementSibling.remove(); return; }
    const y = KR.kurumlar[tr.dataset.k].yillar, mx = Math.max(...Object.values(y).map(v => v.n));
    tr.insertAdjacentHTML("afterend", `<tr class="alt-satir"><td></td><td colspan="9"><div class="yillar"><b>Yıllara göre</b>${Object.entries(y).map(([yil, v]) => `<div class="yil"><span>${yil}</span><span class="yil-bar"><i style="width:${v.n / mx * 100}%"></i></span><b class="${v.fark > 0 ? "d" : v.fark < 0 ? "r" : ""}">%${fmt(v.oran * 100, 0)}</b><span class="not">kıyas %${fmt(v.sans * 100, 0)} · ${v.n} gözlem${v.p < 0.05 ? " · anlamlı" : ""}</span></div>`).join("")}</div></td></tr>`);
  };
}

const KAYNAK_AD = {isyatirim: "İş Yatırım (araştırma sitesi)", garanti: "Garanti BBVA Yatırım", a1capital: "A1 Capital", gcm: "GCM Yatırım",
  marbas: "Marbaş Menkul", ahlatci: "Ahlatcı Yatırım", trive: "Trive Yatırım", gedik_bulten: "Gedik — günlük bülten", gedik_oneri: "Gedik — öneri bülteni", gedik_viop: "Gedik — VİOP"};
const DURUM_AD = {ok: ["Okundu", "d"], "musteri-ozel": ["Müşterilere özel", ""], "pdf-yok": ["İçerik bulunamadı", "r"], "tarih-yok": ["Tarihi okunamadı", "r"],
  "kapsam-disi": ["2022 öncesi", ""], robots: ["Site izin vermiyor", ""]};
async function kaliteGoster() {
  const el = $("#kalite-icerik"); let K;
  try { K = await fetch("data/kalite.json?" + Date.now()).then(r => r.json()); } catch (e) { el.innerHTML = bos("Veri kalitesi raporu henüz yok."); return; }
  const ar = Object.entries(K.arsiv || {}).sort((a, b) => b[1].toplam - a[1].toplam);
  const ak = Object.entries(K.akis || {}).sort((a, b) => b[1].rapor - a[1].rapor);
  el.innerHTML = `<div class="panel"><div class="panel-bas"><h2>Geçmiş arşiv taraması</h2><span class="not">kurum sitelerinden, robots.txt kurallarına uyarak</span></div>
    <div class="tablo-sar"><table class="tablo"><thead><tr><th>Kaynak</th><th class="n">Sayfa</th><th class="n">İşlenen</th>${Object.values(DURUM_AD).map(([a]) => `<th class="n">${a}</th>`).join("")}</tr></thead><tbody>
    ${ar.map(([k, d]) => { const isl = Object.keys(DURUM_AD).reduce((t, x) => t + (d[x] || 0), 0);
      return `<tr><td>${esc(KAYNAK_AD[k] || k)}</td><td class="n">${d.toplam}</td><td class="n"><span class="ilerleme"><i style="width:${d.toplam ? isl / d.toplam * 100 : 0}%"></i></span> %${d.toplam ? fmt(isl / d.toplam * 100, 0) : 0}</td>
        ${Object.entries(DURUM_AD).map(([x, [, c]]) => `<td class="n ${d[x] ? c : "soluk-y"}">${d[x] || "—"}</td>`).join("")}</tr>`; }).join("")}</tbody></table></div></div>
    <div class="panel"><div class="panel-bas"><h2>Günlük akış</h2><span class="not">son 120 gün · ForInvest</span></div>
    <div class="tablo-sar"><table class="tablo"><thead><tr><th>Kurum</th><th class="n">Rapor</th><th class="n">Metni okundu</th><th class="n">Sayısal tahmin çıktı</th></tr></thead><tbody>
    ${ak.map(([k, d]) => `<tr><td>${kurumLink(k)}</td><td class="n">${d.rapor}</td><td class="n ${d.okundu < d.rapor ? "r" : ""}">%${fmt(d.okundu / d.rapor * 100, 0)}</td><td class="n">%${fmt(d.sayisal / d.rapor * 100, 0)}</td></tr>`).join("")}</tbody></table></div>
    <p class="karne-ozet">Sayısal tahmin çıkmayan raporlar (genel yorum, şirket haberi) karneye girmez. Okunamayan sayfalar bir sonraki taramada yeniden denenir.</p></div>`;
}
function karneGrupSec(e) {
  const b = e.target.closest("[data-kgr]"); if (!b) return;
  karneGrup = b.dataset.kgr; karne();
}
function karneGorSec(e) {
  const b = e.target.closest("[data-kg]"); if (!b) return;
  karneGor = b.dataset.kg; try { localStorage.setItem("am_karne", karneGor); } catch (x) {}
  karne();
}
const ALT = {piyasa: [["seviye", "Seviyeler"], ["hedef", "Hedef fiyatlar"], ["sinyal", "Sinyaller"]], kurumlar: [["karne", "Karne"], ["kurum", "Tüm kurumlar"], ["kalite", "Veri kalitesi"]]};
const GRUP = {seviye: "piyasa", hedef: "piyasa", sinyal: "piyasa", karne: "kurumlar", kurum: "kurumlar", kalite: "kurumlar"};
const sonAlt = {};
function git(g) {
  if (ALT[g]) g = sonAlt[g] || ALT[g][0][0];
  if (!document.getElementById("g-" + g)) g = "bugun";
  const grp = GRUP[g] || g;
  if (ALT[grp]) sonAlt[grp] = g;
  document.querySelectorAll(".sek").forEach(b => { b.classList.toggle("aktif", b.dataset.g === grp); b.setAttribute("aria-selected", b.dataset.g === grp); });
  document.querySelectorAll(".gorunum").forEach(s => s.classList.toggle("aktif", s.id === "g-" + g));
  const a = $("#alt-sek"); a.hidden = !ALT[grp];
  if (ALT[grp]) a.innerHTML = ALT[grp].map(([k, ad]) => `<button class="${k === g ? "on" : ""}" data-g="${k}">${ad}</button>`).join("");
  document.body.dataset.g = g; document.body.dataset.grp = grp;
  if (g === "kalite") kaliteGoster();
  history.replaceState(null, "", "#" + g); scrollTo({top: 0, behavior: "smooth"});
}
document.querySelector(".sekmeler").onclick = e => { const b = e.target.closest(".sek"); if (b) git(b.dataset.g); };
$("#alt-sek").onclick = e => { const b = e.target.closest("button"); if (b) git(b.dataset.g); };
const csv = (ad, bas, satirlar) => {
  const h = v => { v = v == null ? "" : String(v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const b = new Blob(["\uFEFF" + [bas, ...satirlar].map(r => r.map(h).join(";")).join("\n")], {type: "text/csv;charset=utf-8"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = ad; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
const tr2 = v => v == null ? "" : String(v).replace(".", ",");
$("#csv-rapor").onclick = () => csv(`rasat-raporlar-${sonGun()}.csv`, ["Tarih", "Kurum", "Başlık", "Tür", "Odak varlık", "Beklenen %", "Ton", "Hedefler", "Bağlantı"],
  suz().map(r => [(r.t || "").replace("T", " "), r.kurum, r.baslik, r.tur, r.odak && r.odak.varlik, tr2(r.odak && r.odak.beklenen), tr2(r.ton), (r.hedefler || []).map(h => `${h.hisse} ${h.hedef}${h.tavsiye ? " " + h.tavsiye : ""}`).join(" | "), r.dosya || r.url]));
$("#csv-hedef").onclick = () => { const rows = []; document.querySelectorAll("#hedef-tablo tbody tr[data-kod]").forEach(tr => rows.push([...tr.cells].slice(0, 8).map(c => c.textContent.trim()))); csv(`rasat-hedef-fiyatlar-${sonGun()}.csv`, ["Hisse", "Kurum", "Ort. hedef", "En düşük", "En yüksek", "Son fiyat", "Potansiyel", "Al-Tut-Sat"], rows); };
const ekranW = () => Math.max(320, Math.min(900, (document.querySelector("main") || document.body).clientWidth - 34));
let yenidenCiz; addEventListener("resize", () => { clearTimeout(yenidenCiz); yenidenCiz = setTimeout(() => { seviyeler(); sinyaller(); }, 300); });
$("#filtre-ac").onclick = () => $(".filtre").classList.toggle("acik");
$("#f-kurum").onchange = e => { F.kurum = e.target.value; sayfa = 60; akis(); };
let zam; $("#ara").oninput = e => { clearTimeout(zam); zam = setTimeout(() => { F.ara = e.target.value.trim(); sayfa = 60; akis(); }, 150); };
const saat = () => $("#saat").textContent = new Date().toLocaleTimeString("tr-TR", {timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", second: "2-digit"}) + " TSİ";
saat(); setInterval(saat, 1000);
git(location.hash.slice(1) || "bugun");
yukle(); setInterval(yukle, 10 * 60 * 1000);


/* ---------- Odak rozeti, ayrıntı penceresi, tam ekran grafik ---------- */
const YON = {yukari: ["▲", "yukari"], asagi: ["▼", "asagi"], yatay: ["◆", "yatay"]};
const KAYNAK = {hedef: "hedef fiyattan", metin: "raporda yazılı", seviye: "ilk seviyeye uzaklık"};
const yzd = v => v == null ? "" : (v > 0 ? "+" : v < 0 ? "−" : "") + "%" + Math.abs(v).toLocaleString("tr-TR", {maximumFractionDigits: 1});
const kisa = t => { const c = t.split(/(?<=\.)\s/); return c.slice(1, 3).join(" ") || c[0]; };
function odakRozet(o) {
  if (!o) return "";
  const [ok, cls] = YON[o.yon] || YON.yatay;
  return `<div class="odak ${cls}"><span class="odak-v">${esc(o.ad)}</span>${o.beklenen != null ? `<span class="odak-y mono">${ok} ${yzd(o.beklenen)}</span><span class="odak-k">${KAYNAK[o.kaynak] || ""}</span>` : `<span class="odak-k">yön belirtilmemiş</span>`}</div>`;
}
function seriBul(v) {
  if (!FY) return null;
  if (FY[v]) return FY[v].map(x => [x[0], x[4]]);
  if (FY.hisse && FY.hisse[v]) return FY.hisse[v];
  return null;
}
function detayGrafik(r) {
  const o = r.odak; if (!o || !o.varlik) return "";
  const seri = seriBul(o.varlik); if (!seri || seri.length < 5) return "";
  const s = seri.slice(-90), d = s.map(x => x[1]);
  const lv = (r.seviyeler || {})[o.varlik] || (r.hisse_seviye || {})[o.varlik] || {};
  const hd = (r.hedefler || []).find(h => h.hisse === o.varlik);
  const cizgi = [...(lv.destek || []).map(v => [v, "#22C38E", "destek"]), ...(lv.direnc || []).map(v => [v, "#F23645", "direnç"]), ...(hd ? [[hd.hedef, "#FFA028", "hedef"]] : [])];
  let lo = Math.min(...d, ...cizgi.map(c => c[0])), hi = Math.max(...d, ...cizgi.map(c => c[0])); const pad = (hi - lo) * .06 || 1; lo -= pad; hi += pad;
  const W = 760, H = 300, L = 8, Rm = 74, T = 14, B = 26, x = i => L + i / (s.length - 1) * (W - L - Rm), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const ri = s.findIndex(p => p[0] >= gun(r.t));
  let g = "";
  for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4; g += `<line x1="${L}" x2="${W - Rm}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(255,255,255,.05)"/><text x="${W - Rm + 6}" y="${y(v) + 4}">${fmt(v)}</text>`; }
  cizgi.forEach(([v, c, ad]) => g += `<line x1="${L}" x2="${W - Rm}" y1="${y(v)}" y2="${y(v)}" stroke="${c}" stroke-dasharray="5 4" stroke-width="1.3"/><text x="${W - Rm + 6}" y="${y(v) + 4}" style="fill:${c}">${fmt(v)}</text>`);
  if (ri >= 0) g += `<line x1="${x(ri)}" x2="${x(ri)}" y1="${T}" y2="${H - B}" stroke="rgba(255,160,40,.5)" stroke-dasharray="2 3"/><text x="${x(ri) - 4}" y="${T + 10}" text-anchor="end" style="fill:#FFA028">rapor günü</text>`;
  g += `<polyline fill="none" stroke="#5B8CFF" stroke-width="2" points="${s.map((p, i) => `${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ")}"/>`;
  g += `<text x="${L}" y="${H - 6}">${gunAd(s[0][0])}</text><text x="${W - Rm}" y="${H - 6}" text-anchor="end">${gunAd(s[s.length - 1][0])}</text>`;
  return `<div class="panel ic"><div class="panel-bas"><h2>${esc(o.ad)} · son 90 gün ve rapordaki seviyeler</h2><span class="not">Büyütmek için grafiğe dokun</span></div><div class="grafik"><svg class="zoom" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.ad)} fiyat grafiği">${g}</svg></div></div>`;
}
function detay(id) {
  const r = R.find(x => String(x.id) === String(id)); if (!r) return;
  const o = r.odak || {}, p = o.fiyat;
  const uz = v => p ? ` <span class="soluk">(${yzd((v / p - 1) * 100)})</span>` : "";
  const sev = Object.entries(r.seviyeler || {}).map(([k, v]) => { const pp = seriBul(k); const kp = pp ? pp.filter(x => x[0] <= gun(r.t)).pop() : null; const u = w => kp ? ` <span class="soluk">(${yzd((w / kp[1] - 1) * 100)})</span>` : "";
    return `<tr><td>${esc((VARLIK[k] || [k])[0])}</td><td class="n d">${(v.destek || []).map(w => fmt(w) + u(w)).join("<br>") || "—"}</td><td class="n r">${(v.direnc || []).map(w => fmt(w) + u(w)).join("<br>") || "—"}</td></tr>`; }).join("");
  const hed = (r.hedefler || []).map(h => { const pp = seriBul(h.hisse); const kp = pp ? pp.filter(x => x[0] <= gun(r.t)).pop() : null;
    return `<tr><td class="kod">${hisseLink(h.hisse)}</td><td class="n">${fmt(h.hedef, 2)} TL</td><td class="n">${kp ? fmt(kp[1], 2) : "—"}</td><td class="n ${kp && h.hedef > kp[1] ? "d" : "r"}">${kp ? yzd((h.hedef / kp[1] - 1) * 100) : "—"}</td><td>${h.tavsiye ? `<span class="tav ${h.tavsiye}">${h.tavsiye}</span>` : "—"}</td></tr>`; }).join("");
  const dag = (o.dagilim || []), mx = Math.max(1, ...dag.map(x => x[1]));
  const yz = (r.yuzdeler || []).map(y => `<span class="olcu"><span class="ad">${esc((VARLIK[y.varlik] || [y.varlik || "genel"])[0])}</span><span class="mono ${y.yuzde > 0 ? "d" : "r"}">${yzd(y.yuzde)}</span></span>`).join("");
  const [ok, cls] = YON[o.yon] || YON.yatay;
  $("#detay-ic").innerHTML = `
    <div class="d-bas"><div><div class="kurumad">${kurumLink(r.kurum)} · ${gunAd(gun(r.t))} ${(r.t || "").slice(11, 16)}</div><h2>${esc(r.baslik)}</h2>
      <div class="etiketler"><span class="etk tur">${esc(r.tur)}</span>${(r.etiketler || []).map(e => `<span class="etk">${esc(e)}</span>`).join("")}</div></div>
      <button class="kapat" data-kapat aria-label="Kapat">✕</button></div>
    ${o.ad ? `<div class="d-odak ${cls}"><div><h5>Ağırlıklı konu</h5><b>${esc(o.ad)}</b>${p ? `<small class="mono">Rapor günü kapanış ${fmt(p)}</small>` : ""}</div>
      <div><h5>Beklenen hareket</h5><b class="mono">${o.beklenen != null ? `${ok} ${yzd(o.beklenen)}` : "—"}</b><small>${o.beklenen != null ? KAYNAK[o.kaynak] || "" : "raporda yön yok"}</small></div>
      ${o.yukari || o.asagi ? `<div><h5>Aralık</h5><b class="mono"><span class="d">↑ ${o.yukari ? yzd(o.yukari.yuzde) : "—"}</span> <span class="soluk">/</span> <span class="r">↓ ${o.asagi ? yzd(o.asagi.yuzde) : "—"}</span></b><small>ilk dirence / ilk desteğe uzaklık</small></div>` : ""}
      <div><h5>Ton</h5>${tonMini(r.ton || 0)}<small class="mono">${(r.ton || 0) >= 0 ? "+" : ""}${(r.ton || 0).toFixed(2)}</small></div></div>` : ""}
    <div class="d-yorum"><h4>Yorum</h4><p>${esc(o.aciklama || "Bu raporda yorumlanabilecek sayısal veri bulunamadı; orijinal rapora bakın.")}</p>${r.ozet ? `<p class="ozet">${esc(r.ozet)}</p>` : ""}
      <p class="not">Yorum, rapordan otomatik çıkarılan sayılar ve rapor günündeki kapanış fiyatıyla hesaplanır; kurumun kendi cümlesi değildir.</p></div>
    ${detayGrafik(r)}
    ${dag.length ? `<div class="d-blok"><h4>Raporda en çok geçen konular</h4>${dag.map(([a, n]) => `<div class="cubuk"><span>${esc(a)}</span><i style="width:${n / mx * 100}%"></i><b class="mono">${n}</b></div>`).join("")}</div>` : ""}
    ${sev ? `<div class="d-blok"><h4>Destek ve direnç seviyeleri</h4><div class="tablo-sar"><table class="tablo mini"><thead><tr><th>Varlık</th><th class="n">Destek</th><th class="n">Direnç</th></tr></thead><tbody>${sev}</tbody></table></div></div>` : ""}
    ${hed ? `<div class="d-blok"><h4>Hedef fiyatlar</h4><div class="tablo-sar"><table class="tablo mini"><thead><tr><th>Hisse</th><th class="n">Hedef</th><th class="n">Rapor günü</th><th class="n">Potansiyel</th><th>Tavsiye</th></tr></thead><tbody>${hed}</tbody></table></div></div>` : ""}
    ${yz ? `<div class="d-blok"><h4>Raporda geçen yüzde beklentileri</h4><div class="veri">${yz}</div></div>` : ""}
    ${r.hisse_seviye && Object.keys(r.hisse_seviye).length ? `<div class="d-blok"><h4>Hisse bazlı teknik seviyeler</h4>${hisseSeviye(r.hisse_seviye).replace("<details class=\"hs\">", "<details class=\"hs\" open>")}</div>` : ""}
    <div class="d-alt"><a class="git birincil" href="${esc(r.dosya || r.url)}" target="_blank" rel="noopener">Orijinal raporu ve grafiklerini aç ↗</a>
      <span class="not">Raporun kendi grafikleri telif hakkı nedeniyle burada kopyalanmaz.</span></div>`;
  $("#detay").hidden = false; document.body.classList.add("kilit");
  history.pushState({detay: r.id}, "", "#rapor-" + r.id);
}
function detayKapat() { if ($("#detay").hidden) return; $("#detay").hidden = true; document.body.classList.remove("kilit"); if (location.hash.startsWith("#rapor-")) history.back(); }
document.addEventListener("click", e => {
  const z = e.target.closest("svg.zoom, .grafik svg");
  if (z && !e.target.closest("#tamekran")) { const k = $("#tamekran-ic"); k.innerHTML = ""; const c = z.cloneNode(true); c.removeAttribute("width"); c.removeAttribute("height"); c.removeAttribute("style"); c.setAttribute("preserveAspectRatio", "xMidYMid meet"); k.appendChild(c); $("#tamekran").hidden = false; document.body.classList.add("kilit"); return; }
  if (e.target.closest("#tamekran")) { $("#tamekran").hidden = true; if ($("#detay").hidden) document.body.classList.remove("kilit"); return; }
  if (e.target.closest("[data-kapat]") || e.target.id === "detay") { detayKapat(); return; }
  const k = e.target.closest("article.rapor.tikla");
  if (k && !e.target.closest("a, summary, details, button")) detay(k.dataset.id);
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { if (!$("#tamekran").hidden) { $("#tamekran").hidden = true; if ($("#detay").hidden) document.body.classList.remove("kilit"); } else detayKapat(); }
  if (e.key === "Enter" && e.target.matches && e.target.matches("article.rapor.tikla")) detay(e.target.dataset.id);
});
window.addEventListener("popstate", () => { if (!location.hash.startsWith("#rapor-") && !$("#detay").hidden) { $("#detay").hidden = true; document.body.classList.remove("kilit"); } });
addEventListener("hashchange", () => { const h = location.hash.slice(1); if (h && !h.startsWith("rapor-") && h !== document.body.dataset.g) git(h); });
