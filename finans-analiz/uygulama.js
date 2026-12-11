"use strict";
const $ = (s, k = document) => k.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = (v, d) => v == null ? "—" : Number(v).toLocaleString("tr-TR", {minimumFractionDigits: d ?? (v < 100 ? 2 : 0), maximumFractionDigits: d ?? (v < 100 ? 2 : 0)});
const medyan = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const gun = t => (t || "").slice(0, 10);
const VARLIK = {XU100: ["BIST 100", 0], XAUUSD: ["Ons Altın ($)", 0], USDTRY: ["USD/TRY", 2]};
const AYLAR = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const gunAd = d => { const [y, m, g] = d.split("-"); return `${+g} ${AYLAR[+m - 1]} ${y}`; };
let R = [], META = {}, F = {tur: "", etiket: "", kurum: "", gun: 7, ara: ""}, sayfa = 60, sirala = {k: "n", y: -1};

async function yukle() {
  const v = "?t=" + Date.now();
  try {
    [R, META] = await Promise.all([fetch("data/raporlar.json" + v).then(r => r.json()), fetch("data/meta.json" + v).then(r => r.json())]);
  } catch { R = []; META = {}; }
  $("#guncel").textContent = META.guncelleme ? "Güncelleme " + META.guncelleme.slice(11, 16) + " · " + gunAd(META.guncelleme.slice(0, 10)) : "Veri bekleniyor";
  filtreKur(); kpi(); akis(); seviyeler(); hedefler(); kurumlar();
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
  $("#f-gun").onclick = e => { const b = e.target.closest(".cip"); if (!b) return; F.gun = +b.dataset.v; sayfa = 60; filtreKur(); akis(); };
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

function kartHtml(r) {
  const olc = [];
  for (const [k, v] of Object.entries(r.seviyeler || {})) {
    const [ad, d] = VARLIK[k] || [k, 0];
    olc.push(`<span class="olcu"><span class="ad">${ad}</span>${v.destek ? `<span class="mono d">D ${v.destek.map(x => fmt(x, d)).join(" / ")}</span>` : ""}${v.direnc ? `<span class="mono r">R ${v.direnc.map(x => fmt(x, d)).join(" / ")}</span>` : ""}</span>`);
  }
  (r.hedefler || []).slice(0, 6).forEach(h => olc.push(`<span class="olcu"><span class="mono" style="font-weight:600">${esc(h.hisse)}</span><span class="mono">${fmt(h.hedef, 2)} TL</span>${h.tavsiye ? `<span class="tav ${h.tavsiye}">${h.tavsiye}</span>` : ""}</span>`));
  return `<article class="rapor">
    <div class="zaman">${(r.t || "").slice(11, 16)}</div>
    <div><div class="kurumad">${esc(r.kurum)}</div><h3>${esc(r.baslik)}</h3>${r.ozet ? `<p class="ozet">${esc(r.ozet)}</p>` : ""}
      <div class="etiketler"><span class="etk tur">${esc(r.tur)}</span>${(r.etiketler || []).map(e => `<span class="etk">${esc(e)}</span>`).join("")}${r.okundu ? "" : `<span class="etk" title="PDF okunamadı veya ek yok">yalnızca bağlantı</span>`}</div>
      ${olc.length ? `<div class="veri">${olc.join("")}</div>` : ""}</div>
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

function seviyeGrafik(kurumlar, d) {
  const hepsi = kurumlar.flatMap(([, v]) => [...(v.destek || []), ...(v.direnc || [])]);
  let lo = Math.min(...hepsi), hi = Math.max(...hepsi); const pad = (hi - lo) * .08 || hi * .01; lo -= pad; hi += pad;
  const W = 900, L = 170, Rm = 20, sat = 28, H = kurumlar.length * sat + 36, x = v => L + (v - lo) / (hi - lo) * (W - L - Rm);
  let g = "";
  for (let i = 0; i <= 5; i++) { const v = lo + (hi - lo) * i / 5, xx = x(v); g += `<line x1="${xx}" x2="${xx}" y1="6" y2="${H - 24}" stroke="rgba(255,255,255,.06)"/><text x="${xx}" y="${H - 8}" text-anchor="middle">${fmt(v, d)}</text>`; }
  kurumlar.forEach(([k, v], i) => {
    const y = 20 + i * sat, ds = v.destek || [], rs = v.direnc || [];
    g += `<text x="${L - 12}" y="${y + 4}" text-anchor="end" style="fill:#C9CDD8;font-family:Inter">${esc(k.length > 22 ? k.slice(0, 21) + "…" : k)}</text>`;
    if (ds.length && rs.length) g += `<line x1="${x(Math.max(...ds))}" x2="${x(Math.min(...rs))}" y1="${y}" y2="${y}" stroke="rgba(255,255,255,.14)" stroke-width="2"/>`;
    ds.forEach(t => g += `<circle cx="${x(t)}" cy="${y}" r="5" fill="#22C38E"><title>${esc(k)} destek ${fmt(t, d)}</title></circle>`);
    rs.forEach(t => g += `<circle cx="${x(t)}" cy="${y}" r="5" fill="#F23645"><title>${esc(k)} direnç ${fmt(t, d)}</title></circle>`);
  });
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
      <div class="grafik">${seviyeGrafik(s.kurumlar, d)}</div></div>`;
  }
  $("#seviyeler").innerHTML = html || `<div class="bos">Henüz destek/direnç seviyesi içeren rapor işlenmedi.</div>`;
}

function hedefler() {
  const sinir = gunSonra(sonGun(), 90), m = {};
  R.filter(r => gun(r.t) >= sinir).forEach(r => (r.hedefler || []).forEach(h => {
    const o = m[h.hisse] ||= {}; if (!o[r.kurum]) o[r.kurum] = {...h, t: r.t, url: r.dosya || r.url};
  }));
  let sat = Object.entries(m).map(([kod, o]) => {
    const l = Object.entries(o), v = l.map(([, h]) => h.hedef), c = t => l.filter(([, h]) => h.tavsiye === t).length;
    return {kod, l, n: l.length, ort: v.reduce((a, b) => a + b, 0) / v.length, min: Math.min(...v), max: Math.max(...v), al: c("AL"), tut: c("TUT"), sat: c("SAT"), son: l.map(([, h]) => h.t).sort().pop()};
  });
  sat.sort((a, b) => (a[sirala.k] > b[sirala.k] ? 1 : -1) * sirala.y);
  if (!sat.length) { $("#hedef-tablo").innerHTML = `<tr><td><div class="bos">Henüz hedef fiyat içeren rapor işlenmedi.</div></td></tr>`; return; }
  const th = (k, ad, n) => `<th data-k="${k}" class="${n ? "n" : ""}">${ad}${sirala.k === k ? (sirala.y > 0 ? " ↑" : " ↓") : ""}</th>`;
  $("#hedef-tablo").innerHTML = `<thead><tr>${th("kod", "Hisse")}${th("n", "Kurum", 1)}${th("ort", "Ort. hedef (TL)", 1)}${th("min", "En düşük", 1)}${th("max", "En yüksek", 1)}<th>Al · Tut · Sat</th>${th("son", "Son güncelleme", 1)}</tr></thead><tbody>` +
    sat.map(s => { const t = s.al + s.tut + s.sat || 1; return `<tr data-kod="${s.kod}"><td class="kod">${s.kod}</td><td class="n">${s.n}</td><td class="n">${fmt(s.ort, 2)}</td><td class="n">${fmt(s.min, 2)}</td><td class="n">${fmt(s.max, 2)}</td><td><span class="dag"><i style="width:${s.al / t * 100}%"></i><i style="width:${s.tut / t * 100}%"></i><i style="width:${s.sat / t * 100}%"></i></span></td><td class="n">${gunAd(gun(s.son))}</td></tr>`; }).join("") + "</tbody>";
  $("#hedef-tablo").onclick = e => {
    const h = e.target.closest("th"); if (h) { const k = h.dataset.k; if (!k) return; sirala = {k, y: sirala.k === k ? -sirala.y : -1}; hedefler(); return; }
    const tr = e.target.closest("tr[data-kod]"); if (!tr) return;
    if (tr.nextElementSibling && tr.nextElementSibling.classList.contains("alt-satir")) { tr.nextElementSibling.remove(); return; }
    const s = sat.find(x => x.kod === tr.dataset.kod);
    tr.insertAdjacentHTML("afterend", `<tr class="alt-satir"><td colspan="7">${s.l.map(([k, h]) => `<a class="olcu" style="display:inline-flex;margin:3px" href="${esc(h.url)}" target="_blank" rel="noopener"><span class="ad">${esc(k)}</span><span class="mono">${fmt(h.hedef, 2)} TL</span>${h.tavsiye ? `<span class="tav ${h.tavsiye}">${h.tavsiye}</span>` : ""}<span class="ad">${gunAd(gun(h.t))}</span></a>`).join("")}</td></tr>`);
  };
}

function kurumlar() {
  const sinir = gunSonra(sonGun(), 29), m = {};
  R.forEach(r => { const o = m[r.kurum] ||= {n: 0, n30: 0, son: r.t, ton: [], tur: {}}; o.n++; if (gun(r.t) >= sinir) o.n30++; if (r.okundu && r.ton) o.ton.push(r.ton); o.tur[r.tur] = (o.tur[r.tur] || 0) + 1; });
  const l = Object.entries(m).sort((a, b) => b[1].n30 - a[1].n30 || b[1].n - a[1].n);
  $("#kurumlar").innerHTML = l.length ? l.map(([k, o]) => { const t = o.ton.length ? o.ton.reduce((a, b) => a + b, 0) / o.ton.length : 0, tur = Object.entries(o.tur).sort((a, b) => b[1] - a[1])[0][0];
    return `<div class="kurumk" data-k="${esc(k)}"><h3>${esc(k)}</h3><div class="satir"><span>Son 30 gün</span><b>${o.n30} rapor</b></div><div class="satir"><span>En sık tür</span><b style="font-family:Inter">${esc(tur)}</b></div><div class="satir"><span>Ortalama ton</span>${tonMini(+t.toFixed(2))}</div><div class="satir"><span>Son rapor</span><b>${gunAd(gun(o.son))}</b></div></div>`; }).join("") : `<div class="bos">Veri birikiyor.</div>`;
  $("#kurumlar").onclick = e => { const k = e.target.closest(".kurumk"); if (!k) return; F = {tur: "", etiket: "", kurum: k.dataset.k, gun: 0, ara: ""}; filtreKur(); akis(); git("akis"); };
}

function git(g) {
  document.querySelectorAll(".sek").forEach(b => b.classList.toggle("aktif", b.dataset.g === g));
  document.querySelectorAll(".gorunum").forEach(s => s.classList.toggle("aktif", s.id === "g-" + g));
  history.replaceState(null, "", "#" + g); scrollTo({top: 0, behavior: "smooth"});
}
document.querySelector(".sekmeler").onclick = e => { const b = e.target.closest(".sek"); if (b) git(b.dataset.g); };
$("#filtre-ac").onclick = () => $(".filtre").classList.toggle("acik");
$("#f-kurum").onchange = e => { F.kurum = e.target.value; sayfa = 60; akis(); };
let zam; $("#ara").oninput = e => { clearTimeout(zam); zam = setTimeout(() => { F.ara = e.target.value.trim(); sayfa = 60; akis(); }, 150); };
const saat = () => $("#saat").textContent = new Date().toLocaleTimeString("tr-TR", {timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit", second: "2-digit"}) + " TSİ";
saat(); setInterval(saat, 1000);
if (location.hash.slice(1) && document.getElementById("g-" + location.hash.slice(1))) git(location.hash.slice(1));
yukle(); setInterval(yukle, 10 * 60 * 1000);
