import json,sys
a=json.load(open(sys.argv[1]))
Z={"ABOBO":(5.4180,-4.0200),"ABOBO PK 18":(5.4450,-4.0380),"ALEPE / MONTEZO / BROFODOUME":(5.5050,-3.9300),"ANYAMA":(5.4950,-4.0520),
"ADJAME CENTRE":(5.3600,-4.0230),"ATTECOUBE":(5.3350,-4.0400),"WILLIAMSVILLE":(5.3750,-4.0200),
"AKOUEDO – PALMERAIE EXTENSION – ABATTA":(5.3720,-3.9300),"BINGERVILLE":(5.3550,-3.8900),"COCODY":(5.3480,-3.9870),"II PLATEAUX":(5.3750,-4.0000),
"RIVIERA 2-4 – PALMERAIE – ANGRE DJOROGOBITE - BONOUMIN":(5.3800,-3.9650),"KOUMASSI":(5.2950,-3.9500),"ANOUMABO":(5.2960,-3.9900),
"MARCORY NORD":(5.3060,-3.9790),"MARCORY SUD":(5.2920,-3.9780),"PLATEAU":(5.3237,-4.0197),"CENTRE":(5.2550,-3.9300),
"ADJOUFFOU /GONZAQ/ ANANI":(5.2500,-3.8950),"VRIDI":(5.2580,-4.0000),"TREICHVILLE":(5.2950,-4.0080),"YOPOUGON":(5.3450,-4.0800)}
LBL={"ADJOUFFOU /GONZAQ/ ANANI":"Port-Bouët Adjouffou / Gonzague / Anani","CENTRE":"Port-Bouët centre","VRIDI":"Port-Bouët Vridi","AKOUEDO – PALMERAIE EXTENSION – ABATTA":"Cocody Akouédo / Palmeraie ext. / Abatta","RIVIERA 2-4 – PALMERAIE – ANGRE DJOROGOBITE - BONOUMIN":"Cocody Riviera 2-4 / Palmeraie / Angré / Djorogobité / Bonoumin","II PLATEAUX":"Cocody II Plateaux","ANOUMABO":"Marcory Anoumabo"}
weeks=sorted({tuple(e["week"]) for e in a if e["region"]=="abidjan"})
out={"source":"Tour de garde UNPPCI, décembre 2026 (PDF transmis par le porteur du projet)","weeks":[list(w) for w in weeks],"zones":{},"items":[]}
for e in a:
    if e["region"]!="abidjan": continue
    z=e["zone"]; key=z
    if "Secteur" in z: key="YOPOUGON"
    lat,lon=Z[key]
    lbl=LBL.get(z, z.replace("YOPOUGON Secteur","Yopougon secteur").title() if "Secteur" in z else z.title())
    out["zones"][lbl]=[lat,lon]
    out["items"].append({"w":weeks.index(tuple(e["week"])),"c":e["section"].title(),"z":lbl,"n":e["name"].title().replace("’","'"),"t":e["phones"],"a":(e["address"] or "").capitalize()})
json.dump(out,open(sys.argv[2],"w"),ensure_ascii=False,separators=(",",":"))
print(len(out["items"]),len(out["zones"]))
