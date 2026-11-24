import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/** The upright 3:4 box of the Dar Al Ber report photo. The server refuses other shapes (3 % tolerance). */
export const RATIO = 3 / 4;
export const MAX_SIDE = 1600;

export interface CropRect { originX: number; originY: number; width: number; height: number }

/**
 * Crop to 3:4: a wide photo is cut at the sides (centred), a tall photo is cut at the bottom (the top, where the face is, stays).
 * Port of crop34 in the PWA's person.js.
 */
export function crop34Rect(w: number, h: number): CropRect {
  if (w / h > RATIO) {
    const cw = Math.round(h * RATIO);
    return { originX: Math.floor((w - cw) / 2), originY: 0, width: cw, height: h };
  }
  return { originX: 0, originY: 0, width: w, height: Math.round(w / RATIO) };
}

/** Largest side after the crop is MAX_SIDE at most. */
export function resizeFor(cw: number, ch: number): { width: number } | null {
  const k = Math.min(1, MAX_SIDE / Math.max(cw, ch));
  return k < 1 ? { width: Math.round(cw * k) } : null;
}

export interface Cropped { uri: string; width: number; height: number }

/** Crops a chosen picture to upright 3:4, max 1600 px, JPEG. The result is a temporary file: the caller copies it to private storage. */
export async function cropTo34(uri: string, width: number, height: number): Promise<Cropped> {
  const r = crop34Rect(width, height);
  const ctx = ImageManipulator.ImageManipulator.manipulate(uri).crop(r);
  const rs = resizeFor(r.width, r.height);
  const out = rs ? ctx.resize(rs) : ctx;
  const img = await out.renderAsync();
  const res = await img.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.9 });
  return { uri: res.uri, width: res.width, height: res.height };
}

/** Picks a photo from the library. Returns null when cancelled. */
export async function pickPhoto(): Promise<{ uri: string; width: number; height: number } | null> {
  // the system photo picker needs no storage permission
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsEditing: false });
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  return { uri: a.uri, width: a.width, height: a.height };
}

/** Takes a photo with the camera. Returns null when cancelled or not allowed. */
export async function takePhoto(): Promise<{ uri: string; width: number; height: number } | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  return { uri: a.uri, width: a.width, height: a.height };
}
