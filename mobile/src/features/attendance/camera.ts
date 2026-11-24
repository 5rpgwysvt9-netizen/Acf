import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { FileRef } from '../../data/types';

/** Takes a face photo with the front camera, max 640 px (the server re-encodes to 640 px). Returns null if cancelled or the camera is not allowed. */
export async function takeFace(): Promise<FileRef | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], cameraType: ImagePicker.CameraType.front, allowsEditing: false, quality: 0.9 });
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  const ctx = ImageManipulator.ImageManipulator.manipulate(a.uri);
  const big = Math.max(a.width, a.height) > 640;
  const img = await (big ? (a.width >= a.height ? ctx.resize({ width: 640 }) : ctx.resize({ height: 640 })) : ctx).renderAsync();
  const out = await img.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.85 });
  return { field: 'photo', uri: out.uri, name: 'face.jpg', type: 'image/jpeg' };
}
