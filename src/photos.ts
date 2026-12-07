import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

const CLE = 'photos-facade-v1';

/** Une pharmacie revient plusieurs semaines : la photo est rattachée à son nom et sa commune. */
export function clePhoto(nom: string, commune: string): string {
  return `${commune}|${nom}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9|]+/g, '-');
}

export async function chargerPhotos(): Promise<Record<string, string>> {
  try {
    return JSON.parse((await AsyncStorage.getItem(CLE)) ?? '{}');
  } catch {
    return {};
  }
}

/**
 * Fait choisir ou prendre une photo, la copie dans le dossier de l'app (le cache du
 * sélecteur peut être vidé) et renvoie la nouvelle table des photos, ou null si annulé.
 */
export async function ajouterPhoto(cle: string, source: 'camera' | 'galerie'): Promise<Record<string, string> | null> {
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: 'images', quality: 0.7, allowsEditing: true, aspect: [4, 3] };
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return null;
  }
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets?.[0]) return null;

  const dossier = new Directory(Paths.document, 'facades');
  if (!dossier.exists) dossier.create({ idempotent: true });
  const dest = new File(dossier, `${cle}-${Date.now()}.jpg`);
  await new File(res.assets[0].uri).copy(dest);

  const photos = await chargerPhotos();
  const ancienne = photos[cle];
  photos[cle] = dest.uri;
  await AsyncStorage.setItem(CLE, JSON.stringify(photos));
  if (ancienne) {
    try {
      const f = new File(ancienne);
      if (f.exists) f.delete();
    } catch {
      // l'ancienne photo n'existe plus : rien à faire
    }
  }
  return photos;
}
