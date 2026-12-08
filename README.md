# PharmaGéo — pharmacies de garde Abidjan

Application Android et iOS (Expo / React Native) qui liste les pharmacies de garde d’Abidjan et des villes de l’intérieur de la semaine, triées par proximité, avec :

- la localisation GPS du téléphone, ou le choix manuel du quartier ;
- la distance et le temps estimé à pied et en voiture ;
- l'appel direct en un geste, et tous les numéros de la pharmacie ;
- l'itinéraire Google Maps à pied ou en voiture ;
- une carte des quartiers de garde ;
- une photo de façade par pharmacie (ajoutée depuis le téléphone ; rien ne s'affiche s'il n'y en a pas).

## Tester sur votre téléphone

1. Installez Node.js (version 20 ou plus) sur un ordinateur.
2. Dans ce dossier : `npm install`, puis `npx expo start`.
3. Installez l'application **Expo Go** sur votre téléphone (Play Store ou App Store) et scannez le QR code affiché.

## Mettre à jour les gardes (chaque mois)

Les données viennent des PDF mensuels du tour de garde (Abidjan et intérieur).

```bash
pdftotext -layout garde-abidjan.pdf abj.txt
pdftotext -layout garde-interieur.pdf int.txt
python3 tools/parse.py abj.txt int.txt gardes-complet.json
python3 tools/build.py gardes-complet.json src/data/gardes.json
```

Vérifiez ensuite quelques fiches dans l'application. Si un quartier nouveau apparaît, ajoutez ses coordonnées dans `tools/build.py` (dictionnaire `Z`).

## Limites connues (v1)

- Les PDF ne donnent pas de coordonnées GPS : chaque pharmacie est placée au centre de son quartier de garde. Les distances sont donc approximatives ; les boutons d'itinéraire, eux, cherchent l'adresse exacte dans Google Maps.
- Les temps sont estimés (marche 4,5 km/h, voiture 18 km/h en ville + 3 min, détour ×1,35).
- Les données sont intégrées à l'application : il faut publier une mise à jour chaque mois.
- Pour une version publiée sur le Play Store, la carte Android a besoin d'une clé Google Maps.

## Étapes suivantes

1. Géolocaliser chaque pharmacie une fois pour toutes (Google Places), puis afficher les vraies distances.
2. Photos de façade via Google Places (avec la mention de l'auteur exigée par Google).
3. Serveur qui publie la liste de la semaine, pour mettre à jour sans republier l'app.
4. Builds Play Store et App Store avec EAS (`npx eas-cli build`).
