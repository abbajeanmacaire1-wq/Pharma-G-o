import re, json, sys
MONTHS={"DECEMBRE":12,"JANVIER":1}
def week(line):
    m=re.search(r"SAMEDI (\d+)(?: (\w+) (\d{4}))? AU VENDREDI (\d+) (\w+) (\d{4})",line)
    if not m: return None
    d1,mo1,y1,d2,mo2,y2=m.groups()
    mo1=mo1 or mo2; y1=y1 or y2
    return f"{y1}-{MONTHS[mo1]:02d}-{int(d1):02d}", f"{y2}-{MONTHS[mo2]:02d}-{int(d2):02d}"
PHONE=re.compile(r"(?<!\d)(\d{2}(?:[ .]?\d{2}){4})(?!\d)")
def parse(path, region):
    out=[];cur=None;wk=None;section=None;zone=None;col=None;mode="24h"
    for raw in open(path,encoding="utf-8"):
        line=raw.rstrip("\n").replace("\f","")
        if not line.strip(): continue
        s=line.strip(); ind=len(line)-len(line.lstrip())
        w=week(s)
        if w: wk=w; cur=None; continue
        if "TOUR DE GARDE" in s: continue
        if re.match(r"(?i)permanence",s): mode="24h" if "24" in s else s; cur=None; continue
        i=line.find("PHCIE")
        if i<0: i=line.find("PHARMACIE")
        if i>=0 and line[:i].strip() and (len(line[:i].strip())>28 or "/" in line[:i] or line[:i].strip().endswith(" LA")): i=-1
        if i>=0:
            pre=line[:i].strip()
            if pre:
                if re.match(r"(?i)secteur",pre): zone=(section or "")+" "+pre if section else pre
                else: zone=pre; mode="24h" if region!="abidjan" else mode
            col=i
            cur={"week":wk,"region":region,"section":section,"zone":zone,"permanence":mode,"raw":line[i:].strip()}
            out.append(cur); continue
        if cur and (col is not None and abs(ind-col)<=2 or ind<5):
            cur["raw"]+=" "+s; continue
        if cur and re.match(r"(ROUTE ALLANT|SOLEIL II)",s):
            cur["raw"]+=" "+s; continue
        if ind>15 or (region!="abidjan" and ind<5):
            if region=="abidjan" and s.upper().startswith("SECTION"): section=re.sub(r"^SECTION D[EU’' ]*\s*","",s.upper()).strip(); zone=None
            else: zone=s
            if region!="abidjan": mode="24h"
            cur=None; continue
        if cur: cur["raw"]+=" "+s
    for e in out:
        if region=="abidjan" and not e["section"]: e["section"]="ABOBO"
        if region=="abidjan" and not e["zone"]: e["zone"]=e["section"]
        r=e.pop("raw")
        phones=[p.replace(" ","").replace(".","") for p in PHONE.findall(r)]
        e["phones"]=list(dict.fromkeys(phones))
        head,_,rest=r.partition("TEL")
        nm=re.split(r"\s*/\s*|\s+[-–]\s*(?=M\.|MME|MLLE|M )",head,maxsplit=1)
        e["name"]=re.sub(r"^PHCIE\s*","PHARMACIE ",nm[0].strip(" -–/"))
        ph=nm[1] if len(nm)>1 else ""
        e["pharmacist"]=ph.strip(" -–/.") or None
        addr=PHONE.sub("",rest.lstrip(". :")); addr=re.sub(r"(\s*/\s*)+"," / ",addr); addr=re.sub(r"^[\s/–-]+|[\s/–-]+$","",addr)
        addr=re.sub(r"^\d{2}(\s\d{2})?\s*/?\s*","",addr) if re.match(r"^\d{2} \d{2}\b",addr) else addr
        e["address"]=addr or None
    return out
a=parse(sys.argv[1],"abidjan")+parse(sys.argv[2],"interieur")
json.dump(a,open(sys.argv[3],"w"),ensure_ascii=False,indent=1)
from collections import Counter
print(len(a)); print(Counter((e["region"],e["week"] and e["week"][0]) for e in a))
print(Counter(e["section"] for e in a if e["region"]=="abidjan"))
print(sum(1 for e in a if not e["phones"]),"sans tel")
