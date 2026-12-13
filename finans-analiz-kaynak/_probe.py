import httpx, re
c = httpx.Client(timeout=40, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0 (compatible; RasatArsiv/1.0)"})
print("ROBOTS", c.get("https://gedik.com/robots.txt").text[:600].replace("\n"," | "))
u = "https://gedik.com/yurt-ici-piyasa-bultenleri/gunluk-bulten/gunluk-bulten-11122026"
h = c.get(u).text
nd = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', h, re.S)
print("NEXTDATA", len(nd.group(1)) if nd else None, (nd.group(1)[:800] if nd else ""))
js = sorted(set(re.findall(r'src="(/_next/static/[^"]+\.js)"', h)))
print("JS", len(js))
api = set()
for j in js:
    t = c.get("https://gedik.com" + j).text
    api |= set(re.findall(r'["`](https?://[a-z0-9.-]*gedik[a-z0-9.-]*\.[a-z]+/[^"`\s]{0,80}|/api/[^"`\s]{0,80})["`]', t))
print("API", sorted(api)[:40])
print("PUSH", re.findall(r'self\.__next_f\.push\(\[1,"(.{0,300})', h)[:3])
