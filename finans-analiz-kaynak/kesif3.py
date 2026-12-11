import httpx, json, re
c=httpx.Client(timeout=60, follow_redirects=True, headers={"User-Agent":"Mozilla/5.0"})
t=c.get("https://www.spdrgoldshares.com/assets/dynamic/GLD/GLD_US_archive_EN.csv").text
print("GLD", len(t), repr(t[:600]))
r=c.get("https://api.imf.org/external/sdmx/3.0/structure/dataflow/IMF.STA/IRFCL?references=all&detail=referencepartial")
j=r.json(); d=j.get("data",{})
for ds in d.get("dataStructures",[]):
    for dim in ds["dataStructureComponents"]["dimensionList"]["dimensions"]:
        print("DIM", dim["id"], dim.get("localRepresentation",{}).get("enumeration"))
for cl in d.get("codelists",[]):
    if "INDICATOR" in cl["id"]:
        for code in cl.get("codes",[]):
            n=code.get("name","")
            if re.search(r"gold", n, re.I): print("IND", code["id"], n[:120])
for u in ["https://api.imf.org/external/sdmx/3.0/data/dataflow/IMF.STA/IRFCL/+/CHN.*.*.M?attributes=none&measures=all",
          "https://api.imf.org/external/sdmx/2.1/data/IMF.STA,IRFCL/CHN...M?startPeriod=2026-01"]:
    r=c.get(u, headers={"Accept":"application/json"}); print("\nDATA",u,r.status_code,r.text[:800].replace("\n"," "))
