import sys, os, re
sys.path.insert(0, os.path.dirname(__file__)); import baglam, pymupdf
sayfa = baglam.c.get("https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Istatistikler/Egilim+Anketleri/Piyasa+Katilimcilari+Anketi/").text
m = re.search(r'href="([^"]*PKA_Rapor\.pdf[^"]*)"', sayfa)
d = pymupdf.open(stream=baglam.c.get("https://www.tcmb.gov.tr" + m.group(1).replace("&amp;", "&")).content, filetype="pdf")
t = re.sub(r"\s+", " ", " ".join(p.get_text() for p in d))
for s in re.split(r"(?<=[.])\s+(?=[A-ZÇĞİÖŞÜ0-9])", t):
    if "beklenti" in s.lower() and re.search(r"\d", s): print("S:", s[:400])
