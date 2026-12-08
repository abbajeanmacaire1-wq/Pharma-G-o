import re, json, sys
MONTHS={"NOVEMBRE":11,"DECEMBRE":12,"JANVIER":1}
import datetime
def rng(txt):
    """'SAMEDI 05 AU SAMEDI 12 DECEMBRE 2026' -> (debut, fin) ; un samedi->samedi finit la veille."""
    a,b=txt.split(" AU ",1)
    def part(x):
        m=re.search(r"(\d{1,2})(?:\s+(NOVEMBRE|DECEMBRE|JANVIER))?(?:\s+(\d{4}))?",x)
        return int(m.group(1)),m.group(2),m.group(3)
    d1,m1,y1=part(a); d2,m2,y2=part(b)
    m1=m1 or m2
    y2=int(y2) if y2 else (2027 if m2=="JANVIER" else 2026)
    y1=int(y1) if y1 else (y2 if MONTHS[m1]<=MONTHS[m2] else y2-1)
    deb=datetime.date(y1,MONTHS[m1],d1); fin=datetime.date(y2,MONTHS[m2],d2)
    if b.strip().startswith("SAMEDI") and a.strip().startswith("SAMEDI"): fin-=datetime.timedelta(days=1)
    return deb.isoformat(),fin.isoformat()
def week(line):
    m=re.search(r"SAMEDI (\d+)(?: (\w+) (\d{4}))? AU VENDREDI (\d+) (\w+) (\d{4})",line)
    if not m: return None
    d1,mo1,y1,d2,mo2,y2=m.groups()
    mo1=mo1 or mo2; y1=y1 or y2
    return f"{y1}-{MONTHS[mo1]:02d}-{int(d1):02d}", f"{y2}-{MONTHS[mo2]:02d}-{int(d2):02d}"
PHONE=re.compile(r"(?<!\d)(\d{2}(?:[ .]?\d{2}){4})(?!\d)")
def parse(path, region):
    out=[];cur=None;wk=None;section=None;zone=None;col=None;mode="24h";sub=False
    for raw in open(path,encoding="utf-8"):
        line=raw.rstrip("\n").replace("\f","")
        if not line.strip(): continue
        s=line.strip(); ind=len(line)-len(line.lstrip())
        if s.startswith("SOUS SECTION"):
            sub=True; zone=re.sub(r"^SOUS SECTION\s+(DE\s+|D[’']\s*)?","",s).strip(); cur=None; continue
        if sub:
            if "TOUR DE GARDE" in s: continue
            m=re.match(r"((?:SAMEDI|LUNDI)\s.*?\sAU\s(?:SAMEDI|DIMANCHE|VENDREDI)\s[^:]*?)\s*:\s*(.*)$",s)
            rest=s
            if m: wk=rng(m.group(1)); rest=m.group(2).strip(); cur=None
            if rest.startswith("PHCIE"):
                cur={"week":wk,"region":region,"section":None,"zone":zone,"permanence":"24h","raw":rest}; out.append(cur)
            elif rest and cur: cur["raw"]+=" "+rest
            continue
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
