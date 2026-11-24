/** The name the server gave (filename*=UTF-8''… carries the Arabic), else the plain one, else the fallback. */
export function filenameFrom(cd: string | null | undefined, fallback: string): string {
  const header = cd ?? '';
  const u = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header);
  const m = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  let name = fallback;
  if (u) { try { name = decodeURIComponent(u[1].trim()); } catch { name = m ? m[1] : fallback; } } else if (m) name = m[1];
  return safeName(name) || safeName(fallback) || 'file';
}

/** No folders, no control characters, not hidden, not too long; the name stays readable (Arabic is kept). */
export function safeName(n: string): string {
  const cleaned = n.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^\.+/, '').trim();
  if (cleaned.length <= 120) return cleaned;
  const dot = cleaned.lastIndexOf('.');
  const ext = dot > 0 && cleaned.length - dot <= 8 ? cleaned.slice(dot) : '';
  return cleaned.slice(0, 120 - ext.length) + ext;
}

export function mimeOf(name: string): string {
  const e = name.toLowerCase().split('.').pop() ?? '';
  return ({ pdf: 'application/pdf', zip: 'application/zip', csv: 'text/csv', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', webm: 'audio/webm' } as Record<string, string>)[e] ?? 'application/octet-stream';
}
export const isImageName = (name: string) => /\.(jpe?g|png|webp)$/i.test(name);
