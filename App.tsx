import { StatusBar } from 'expo-status-bar';
import * as Location from 'expo-location';
import { useEffect, useMemo, useState } from 'react';
import {
  ActionSheetIOS,
  Alert,
  FlatList,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import MapView, { Marker } from 'react-native-maps';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import {
  PHARMACIES,
  QUARTIERS,
  SEMAINES,
  SOURCE,
  dateReference,
  deGarde,
  formatTel,
  libelleSemaine,
  semaineCourante,
  type LatLon,
  type Pharmacie,
} from './src/gardes';
import { estimation, formatKm, formatMin, lienItineraire } from './src/geo';
import { ajouterPhoto, chargerPhotos, clePhoto } from './src/photos';

const VERT = '#128c65';
const VERT_FONCE = '#0e7353';
const ORANGE = '#f77f00';
const ABIDJAN: LatLon = { lat: 5.345, lon: -4.0 };

// Sur Android, la carte Google exige une clé API ; sans elle, elle planterait.
const CARTE_DISPO = Platform.OS !== 'android' || !!Constants.expoConfig?.android?.config?.googleMaps?.apiKey;

function avecDelai<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Error('délai dépassé')), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        ok(v);
      },
      (e) => {
        clearTimeout(t);
        ko(e);
      },
    );
  });
}

type Position = { pos: LatLon; libelle: string; gps: boolean };

export default function App() {
  return (
    <SafeAreaProvider>
      <Ecran />
    </SafeAreaProvider>
  );
}

function Ecran() {
  const courante = semaineCourante();
  const [semaine, setSemaine] = useState(courante >= 0 ? courante : 0);
  const [position, setPosition] = useState<Position | null>(null);
  const [etatGps, setEtatGps] = useState<'attente' | 'refuse' | 'ok' | 'erreur'>('attente');
  const [vue, setVue] = useState<'liste' | 'carte'>('liste');
  const [recherche, setRecherche] = useState('');
  const [choixQuartier, setChoixQuartier] = useState(false);
  const [erreurGps, setErreurGps] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Record<string, string>>({});

  useEffect(() => {
    chargerPhotos().then(setPhotos);
    localiser();
  }, []);

  async function localiser() {
    setEtatGps('attente');
    setErreurGps(null);
    try {
      let perm = await Location.getForegroundPermissionsAsync();
      if (!perm.granted && perm.canAskAgain) perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setEtatGps('refuse');
        setErreurGps(
          perm.canAskAgain
            ? 'Localisation refusée : choisissez votre quartier.'
            : 'Localisation bloquée : autorisez-la dans les réglages de l’app (Autorisations > Position).',
        );
        if (!perm.canAskAgain) {
          Alert.alert('Localisation bloquée', 'Autorisez la position pour PharmaGéo dans les réglages.', [
            { text: 'Plus tard', style: 'cancel' },
            { text: 'Ouvrir les réglages', onPress: () => Linking.openSettings() },
          ]);
        }
        return;
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        if (Platform.OS === 'android') {
          try {
            await Location.enableNetworkProviderAsync(); // fenêtre système « Activer la localisation »
          } catch {
            // l'utilisateur a refusé d'activer la localisation
          }
        }
        if (!(await Location.hasServicesEnabledAsync())) {
          setEtatGps('erreur');
          setErreurGps('La localisation du téléphone est désactivée : activez-la, puis touchez « Me localiser ».');
          return;
        }
      }
      // Position récente connue (instantanée), puis position précise avec délai maximum.
      const derniere = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 }).catch(() => null);
      if (derniere) appliquer(derniere);
      const precise = await avecDelai(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, mayShowUserSettingsDialog: true }),
        20000,
      ).catch(() => avecDelai(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }), 15000));
      appliquer(precise);
    } catch (e) {
      setEtatGps('erreur');
      setErreurGps(
        `Position introuvable (${e instanceof Error ? e.message : String(e)}). Allez près d’une fenêtre ou choisissez votre quartier.`,
      );
    }
  }

  function appliquer(p: Location.LocationObject) {
    setPosition({ pos: { lat: p.coords.latitude, lon: p.coords.longitude }, libelle: 'Votre position', gps: true });
    setEtatGps('ok');
    setErreurGps(null);
  }

  const liste = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    const origine = position?.pos ?? ABIDJAN;
    const ref = dateReference(semaine);
    return PHARMACIES.filter((p) => deGarde(p, ref))
      .filter((p) => !q || `${p.nom} ${p.quartier} ${p.commune} ${p.ville} ${p.adresse}`.toLowerCase().includes(q))
      .map((p) => ({ p, e: estimation(origine, p.pos) }))
      .sort((a, b) => a.e.km - b.e.km);
  }, [semaine, recherche, position]);

  const zonesCarte = useMemo(() => {
    const m = new Map<string, { pos: LatLon; n: number }>();
    const ref = dateReference(semaine);
    for (const p of PHARMACIES) {
      if (!deGarde(p, ref)) continue;
      const z = m.get(p.quartier) ?? { pos: p.pos, n: 0 };
      z.n++;
      m.set(p.quartier, z);
    }
    const origine = position?.pos ?? ABIDJAN;
    return [...m.entries()].sort((a, b) => estimation(origine, a[1].pos).km - estimation(origine, b[1].pos).km);
  }, [semaine, position]);

  function demanderPhoto(p: Pharmacie) {
    const cle = clePhoto(p.nom, p.commune);
    const lancer = async (src: 'camera' | 'galerie') => {
      const r = await ajouterPhoto(cle, src);
      if (r) setPhotos(r);
    };
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: ['Prendre une photo', 'Choisir dans la galerie', 'Annuler'], cancelButtonIndex: 2, title: 'Photo de la façade' },
        (i) => (i === 0 ? lancer('camera') : i === 1 ? lancer('galerie') : undefined),
      );
    } else {
      Alert.alert('Photo de la façade', p.nom, [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Galerie', onPress: () => lancer('galerie') },
        { text: 'Appareil photo', onPress: () => lancer('camera') },
      ]);
    }
  }

  const messagePosition =
    etatGps === 'attente'
      ? 'Recherche de votre position…'
      : (erreurGps ?? position?.libelle ?? 'Choisissez votre quartier.');

  return (
    <SafeAreaView style={s.fond} edges={['top', 'left', 'right']}>
      <StatusBar style="light" />
      <View style={s.entete}>
        <View style={s.titreLigne}>
          <View style={s.logo}>
            <Text style={s.logoCroix}>+</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.titre}>Pharmacies de garde</Text>
            <Text style={s.sousTitre}>Abidjan et intérieur · {libelleSemaine(semaine)}</Text>
          </View>
        </View>

        {courante < 0 && (
          <Text style={s.alerte}>La liste de garde n'est plus à jour : la semaine en cours n'y figure pas.</Text>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.puces}>
          {SEMAINES.map((_, i) => (
            <Pressable key={i} onPress={() => setSemaine(i)} style={[s.puce, i === semaine && s.puceActive]}>
              <Text style={[s.puceTexte, i === semaine && s.puceTexteActive]}>
                {i === courante ? 'Cette semaine' : libelleSemaine(i).replace('Du samedi ', 'Sam. ').replace(' au vendredi ', ' → ')}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={s.posLigne}>
          <Text style={s.posTexte} numberOfLines={3}>
            {messagePosition}
          </Text>
          <Pressable onPress={localiser} style={s.btnClair} accessibilityRole="button">
            <Text style={s.btnClairTexte}>Me localiser</Text>
          </Pressable>
          <Pressable onPress={() => setChoixQuartier(true)} style={s.btnClair} accessibilityRole="button">
            <Text style={s.btnClairTexte}>Quartier</Text>
          </Pressable>
        </View>
      </View>

      <View style={s.onglets}>
        {(['liste', 'carte'] as const).map((v) => (
          <Pressable key={v} onPress={() => setVue(v)} style={[s.onglet, vue === v && s.ongletActif]}>
            <Text style={[s.ongletTexte, vue === v && s.ongletTexteActif]}>{v === 'liste' ? 'Liste' : CARTE_DISPO ? 'Carte' : 'Lieux'}</Text>
          </Pressable>
        ))}
      </View>

      {vue === 'liste' ? (
        <FlatList
          data={liste}
          keyExtractor={(x) => x.p.id}
          contentContainerStyle={s.liste}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <TextInput
              value={recherche}
              onChangeText={setRecherche}
              placeholder="Nom, quartier ou ville…"
              placeholderTextColor="#7a8b84"
              style={s.recherche}
              clearButtonMode="while-editing"
            />
          }
          ListEmptyComponent={<Text style={s.vide}>Aucune pharmacie de garde ne correspond à cette recherche.</Text>}
          ListFooterComponent={
            <Text style={s.note}>
              Source : {SOURCE}. Les distances sont calculées jusqu'au centre du quartier de garde, car la liste officielle ne
              donne pas les coordonnées GPS : touchez « À pied » ou « En voiture » pour le trajet exact. Vérifiez par
              téléphone avant de vous déplacer.
            </Text>
          }
          renderItem={({ item: { p, e } }) => (
            <Fiche
              p={p}
              km={e.km}
              marche={e.marcheMin}
              voiture={e.voitureMin}
              avecPosition={!!position}
              photo={photos[clePhoto(p.nom, p.commune)]}
              onPhoto={() => demanderPhoto(p)}
            />
          )}
        />
      ) : !CARTE_DISPO ? (
        <FlatList
          data={zonesCarte}
          keyExtractor={([nom]) => nom}
          contentContainerStyle={s.liste}
          ListHeaderComponent={<Text style={s.note}>Quartiers d'Abidjan et villes de garde. Touchez-en un pour voir ses pharmacies.</Text>}
          renderItem={({ item: [nom, z] }) => (
            <Pressable
              style={s.fiche}
              onPress={() => {
                setRecherche(nom);
                setVue('liste');
              }}
            >
              <View style={s.ficheCorps}>
                <Text style={s.nom}>{nom}</Text>
                <Text style={s.adresse}>
                  {z.n} pharmacie{z.n > 1 ? 's' : ''} de garde
                  {position ? ` · ≈ ${formatKm(estimation(position.pos, z.pos).km)}` : ''}
                </Text>
              </View>
            </Pressable>
          )}
        />
      ) : (
        <MapView
          style={{ flex: 1 }}
          showsUserLocation={position?.gps ?? false}
          initialRegion={{
            latitude: position?.pos.lat ?? ABIDJAN.lat,
            longitude: position?.pos.lon ?? ABIDJAN.lon,
            latitudeDelta: 0.22,
            longitudeDelta: 0.22,
          }}
        >
          {zonesCarte.map(([nom, z]) => (
            <Marker
              key={nom}
              coordinate={{ latitude: z.pos.lat, longitude: z.pos.lon }}
              title={nom}
              description={`${z.n} pharmacie${z.n > 1 ? 's' : ''} de garde · toucher pour voir la liste`}
              pinColor={VERT}
              onCalloutPress={() => {
                setRecherche(nom);
                setVue('liste');
              }}
            />
          ))}
          {position && !position.gps && (
            <Marker coordinate={{ latitude: position.pos.lat, longitude: position.pos.lon }} title="Vous" pinColor={ORANGE} />
          )}
        </MapView>
      )}

      <Modal visible={choixQuartier} animationType="slide" onRequestClose={() => setChoixQuartier(false)}>
        <SafeAreaView style={s.fond}>
          <View style={s.modalEntete}>
            <Text style={s.modalTitre}>Où êtes-vous ?</Text>
            <Pressable onPress={() => setChoixQuartier(false)} style={s.btnSombre}>
              <Text style={s.btnSombreTexte}>Fermer</Text>
            </Pressable>
          </View>
          <FlatList
            data={[...QUARTIERS].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))}
            keyExtractor={(q) => q.nom}
            renderItem={({ item }) => (
              <Pressable
                style={s.quartier}
                onPress={() => {
                  setPosition({ pos: item.pos, libelle: `Quartier : ${item.nom}`, gps: false });
                  setChoixQuartier(false);
                }}
              >
                <Text style={s.quartierTexte}>{item.nom}</Text>
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function Fiche(props: {
  p: Pharmacie;
  km: number;
  marche: number;
  voiture: number;
  avecPosition: boolean;
  photo?: string;
  onPhoto: () => void;
}) {
  const { p, photo } = props;
  const [principal, ...autres] = p.telephones;
  const ouvrir = (url: string) =>
    Linking.openURL(url).catch(() => Alert.alert('Impossible d’ouvrir', 'Aucune application ne peut ouvrir ce lien.'));

  return (
    <View style={s.fiche}>
      {photo ? <Image source={{ uri: photo }} style={s.photo} accessibilityLabel={`Façade de ${p.nom}`} /> : null}
      <View style={s.ficheCorps}>
        <Text style={s.badge}>{p.horaires ? 'De garde · horaires réduits' : 'De garde · 24 h/24'}</Text>
        {p.horaires ? <Text style={s.petit}>{p.horaires}</Text> : null}
        <Text style={s.nom}>{p.nom}</Text>
        <Text style={s.adresse}>
          {p.ville === 'Abidjan' ? `Abidjan, ${p.quartier}` : p.ville}
          {p.adresse ? ` · ${p.adresse}` : ''}
        </Text>
        {props.avecPosition && (
          <Text style={s.eta}>
            ≈ {formatKm(props.km)} · à pied <Text style={s.gras}>{props.km > 8 ? 'trop loin' : formatMin(props.marche)}</Text> · en
            voiture <Text style={s.gras}>{formatMin(props.voiture)}</Text>
          </Text>
        )}
        <View style={s.actions}>
          {principal ? (
            <Pressable style={s.btnAppel} onPress={() => ouvrir(`tel:${principal}`)} accessibilityRole="button">
              <Text style={s.btnAppelTexte}>Appeler {formatTel(principal)}</Text>
            </Pressable>
          ) : null}
          <Pressable style={s.btnContour} onPress={() => ouvrir(lienItineraire(p.nom, p.adresse, p.commune, p.ville, 'walking'))}>
            <Text style={s.btnContourTexte}>À pied</Text>
          </Pressable>
          <Pressable style={s.btnContour} onPress={() => ouvrir(lienItineraire(p.nom, p.adresse, p.commune, p.ville, 'driving'))}>
            <Text style={s.btnContourTexte}>En voiture</Text>
          </Pressable>
        </View>
        {autres.length > 0 && (
          <View style={s.autresTel}>
            <Text style={s.petit}>Autres numéros :</Text>
            {autres.map((t) => (
              <Pressable key={t} onPress={() => ouvrir(`tel:${t}`)} hitSlop={8}>
                <Text style={s.lienTel}>{formatTel(t)}</Text>
              </Pressable>
            ))}
          </View>
        )}
        <Pressable onPress={props.onPhoto} hitSlop={8}>
          <Text style={s.lienPhoto}>{photo ? 'Changer la photo de façade' : 'Ajouter une photo de façade'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  fond: { flex: 1, backgroundColor: '#f4f7f5' },
  entete: { backgroundColor: VERT_FONCE, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, gap: 10 },
  titreLigne: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 40, height: 40, borderRadius: 10, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  logoCroix: { color: VERT, fontSize: 34, fontWeight: '900', lineHeight: 38 },
  titre: { color: '#fff', fontSize: 22, fontWeight: '800' },
  sousTitre: { color: '#d6efe4', fontSize: 14 },
  alerte: { backgroundColor: ORANGE, color: '#fff', padding: 8, borderRadius: 8, fontWeight: '700' },
  puces: { gap: 8 },
  puce: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: '#ffffff22' },
  puceActive: { backgroundColor: '#fff' },
  puceTexte: { color: '#fff', fontSize: 14 },
  puceTexteActive: { color: VERT_FONCE, fontWeight: '800' },
  posLigne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  posTexte: { flex: 1, color: '#fff', fontSize: 14 },
  btnClair: { backgroundColor: ORANGE, borderRadius: 10, paddingHorizontal: 12, minHeight: 40, justifyContent: 'center' },
  btnClairTexte: { color: '#fff', fontWeight: '800', fontSize: 14 },
  onglets: { flexDirection: 'row', margin: 12, marginBottom: 0, backgroundColor: '#fff', borderRadius: 12, padding: 3 },
  onglet: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  ongletActif: { backgroundColor: VERT },
  ongletTexte: { fontSize: 15, color: '#10201a' },
  ongletTexteActif: { color: '#fff', fontWeight: '800' },
  liste: { padding: 12, gap: 12, paddingBottom: 40 },
  recherche: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#dfe7e3',
    paddingHorizontal: 14,
    minHeight: 46,
    fontSize: 16,
    color: '#10201a',
  },
  vide: { textAlign: 'center', color: '#5b6d66', padding: 24 },
  note: { color: '#5b6d66', fontSize: 13, lineHeight: 18, marginTop: 8 },
  fiche: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#dfe7e3', overflow: 'hidden' },
  photo: { width: '100%', aspectRatio: 4 / 3, backgroundColor: '#dfe9e4' },
  ficheCorps: { padding: 14, gap: 6 },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#0b7a5522',
    color: VERT,
    fontWeight: '800',
    fontSize: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  nom: { fontSize: 18, fontWeight: '800', color: '#10201a' },
  adresse: { fontSize: 14, color: '#5b6d66', lineHeight: 19 },
  eta: { fontSize: 15, color: '#10201a' },
  gras: { fontWeight: '800' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  btnAppel: { backgroundColor: VERT, borderRadius: 12, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' },
  btnAppelTexte: { color: '#fff', fontWeight: '800', fontSize: 15 },
  btnContour: { borderWidth: 1, borderColor: '#cfdad5', borderRadius: 12, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' },
  btnContourTexte: { color: '#10201a', fontWeight: '700', fontSize: 15 },
  autresTel: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  petit: { fontSize: 13, color: '#5b6d66' },
  lienTel: { fontSize: 14, color: VERT, fontWeight: '700' },
  lienPhoto: { fontSize: 14, color: ORANGE, fontWeight: '700', marginTop: 4 },
  modalEntete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16 },
  modalTitre: { fontSize: 22, fontWeight: '800', color: '#10201a' },
  btnSombre: { backgroundColor: VERT, borderRadius: 10, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  btnSombreTexte: { color: '#fff', fontWeight: '800' },
  quartier: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#e3ebe7' },
  quartierTexte: { fontSize: 16, color: '#10201a' },
});
