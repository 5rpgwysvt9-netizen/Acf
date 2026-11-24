import * as ImageManipulator from 'expo-image-manipulator';
import { shootImage } from '../../ui/pickers';
import type { FileRef } from '../../data/types';

/** Takes a face photo with the front camera, max 640 px (the server re-encodes to 640 px). Returns null if cancelled or the camera is not allowed (the person is then told how to allow it). */
export async function takeFace(): Promise<FileRef | null> {
  const a = await shootImage({ front: true, quality: 0.9 });
  if (!a) return null;
  const ctx = ImageManipulator.ImageManipulator.manipulate(a.uri);
  const big = Math.max(a.width, a.height) > 640;
  const img = await (big ? (a.width >= a.height ? ctx.resize({ width: 640 }) : ctx.resize({ height: 640 })) : ctx).renderAsync();
  const out = await img.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.85 });
  return { field: 'photo', uri: out.uri, name: 'face.jpg', type: 'image/jpeg' };
}
