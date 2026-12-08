import json,sys
a=json.load(open(sys.argv[1]))
Z={"ABOBO":(5.4180,-4.0200),"ABOBO PK 18":(5.4450,-4.0380),"ALEPE / MONTEZO / BROFODOUME":(5.5050,-3.9300),"ANYAMA":(5.4950,-4.0520),
"ADJAME CENTRE":(5.3600,-4.0230),"ATTECOUBE":(5.3350,-4.0400),"WILLIAMSVILLE":(5.3750,-4.0200),
"AKOUEDO – PALMERAIE EXTENSION – ABATTA":(5.3720,-3.9300),"BINGERVILLE":(5.3550,-3.8900),"COCODY":(5.3480,-3.9870),"II PLATEAUX":(5.3750,-4.0000),
"RIVIERA 2-4 – PALMERAIE – ANGRE DJOROGOBITE - BONOUMIN":(5.3800,-3.9650),"KOUMASSI":(5.2950,-3.9500),"ANOUMABO":(5.2960,-3.9900),
"MARCORY NORD":(5.3060,-3.9790),"MARCORY SUD":(5.2920,-3.9780),"PLATEAU":(5.3237,-4.0197),"CENTRE":(5.2550,-3.9300),
"ADJOUFFOU /GONZAQ/ ANANI":(5.2500,-3.8950),"VRIDI":(5.2580,-4.0000),"TREICHVILLE":(5.2950,-4.0080),"YOPOUGON":(5.3450,-4.0800)}
# Villes de l'intérieur : centre-ville approximatif.
V={"ABENGOUROU":(6.7297,-3.4964),"ABOISSO":(5.4677,-3.2072),"ADIAKE":(5.2863,-3.3040),"ADZOPE":(6.1067,-3.8608),"AGBOVILLE":(5.9280,-4.2131),
"AGNIBILEKRO":(7.1310,-3.2040),"AZAGUIE":(5.6300,-4.0800),"BAYOTA":(5.8700,-5.7700),"BONDOUKOU":(8.0402,-2.8000),"BONOUA":(5.2717,-3.5961),
"BOUAFLE":(6.9903,-5.7442),"BOUAKE":(7.6939,-5.0303),"DABOU":(5.3256,-4.3767),"DALOA":(6.8774,-6.4502),"DANANE":(7.2596,-8.1550),
"DIEGONEFLA":(6.1500,-5.6333),"DIVO":(5.8372,-5.3572),"DUEKOUE":(6.7419,-7.3492),"GAGNOA":(6.1319,-5.9506),"GRAND-BASSAM":(5.2118,-3.7388),
"GUIGLO":(6.5436,-7.4933),"HIRE":(6.1833,-5.2833),"ISSIA":(6.4922,-6.5856),"KATIOLA":(8.1333,-5.1000),"KORHOGO":(9.4580,-5.6296),
"MAN":(7.4125,-7.5538),"ODIENNE":(9.5100,-7.5692),"OUME":(6.3833,-5.4167),"SAN PEDRO":(4.7485,-6.6363),"SINFRA":(6.6210,-5.9114),
"SOUBRE":(5.7853,-6.6083),"TIASSALE":(5.8984,-4.8228),"YAMOUSSOUKRO":(6.8276,-5.2893)}
VLBL={"ABENGOUROU":"Abengourou","ABOISSO":"Aboisso","ADIAKE":"Adiaké","ADZOPE":"Adzopé","AGBOVILLE":"Agboville","AGNIBILEKRO":"Agnibilékrou","AZAGUIE":"Azaguié",
"BAYOTA":"Bayota","BONDOUKOU":"Bondoukou","BONOUA":"Bonoua","BOUAFLE":"Bouaflé","BOUAKE":"Bouaké","DABOU":"Dabou","DALOA":"Daloa","DANANE":"Danané",
"DIEGONEFLA":"Diégonéfla","DIVO":"Divo","DUEKOUE":"Duékoué","GAGNOA":"Gagnoa","GRAND-BASSAM":"Grand-Bassam","GUIGLO":"Guiglo","HIRE":"Hiré","ISSIA":"Issia",
"KATIOLA":"Katiola","KORHOGO":"Korhogo","MAN":"Man","ODIENNE":"Odienné","OUME":"Oumé","SAN PEDRO":"San-Pédro","SINFRA":"Sinfra","SOUBRE":"Soubré",
"TIASSALE":"Tiassalé","YAMOUSSOUKRO":"Yamoussoukro"}
LBL={"ADJOUFFOU /GONZAQ/ ANANI":"Port-Bouët Adjouffou / Gonzague / Anani","CENTRE":"Port-Bouët centre","VRIDI":"Port-Bouët Vridi","AKOUEDO – PALMERAIE EXTENSION – ABATTA":"Cocody Akouédo / Palmeraie ext. / Abatta","RIVIERA 2-4 – PALMERAIE – ANGRE DJOROGOBITE - BONOUMIN":"Cocody Riviera 2-4 / Palmeraie / Angré / Djorogobité / Bonoumin","II PLATEAUX":"Cocody II Plateaux","ANOUMABO":"Marcory Anoumabo"}
weeks=sorted({tuple(e["week"]) for e in a if e["region"]=="abidjan"})
out={"source":"Tour de garde des pharmacies, décembre 2026 (PDF Abidjan et intérieur)","weeks":[list(w) for w in weeks],"zones":{},"items":[]}
for e in a:
    if e["week"][1] < weeks[0][0]: continue  # semaines déjà passées avant le mois
    z=e["zone"]
    if e["region"]=="abidjan":
        key="YOPOUGON" if "Secteur" in z else z
        lat,lon=Z[key]
        lbl=LBL.get(z, z.replace("YOPOUGON Secteur","Yopougon secteur").title() if "Secteur" in z else z.title())
        ville="Abidjan"; commune=e["section"].title()
    else:
        lat,lon=V[z]; lbl=VLBL[z]; ville=lbl; commune=lbl
    out["zones"][lbl]=[lat,lon]
    it={"d":e["week"][0],"f":e["week"][1],"v":ville,"c":commune,"z":lbl,"n":e["name"].title().replace("’","'"),"t":e["phones"],"a":(e["address"] or "").capitalize()}
    if e["permanence"]!="24h": it["h"]=e["permanence"].capitalize()
    out["items"].append(it)
json.dump(out,open(sys.argv[2],"w"),ensure_ascii=False,separators=(",",":"))
print(len(out["items"]),len(out["zones"]))
