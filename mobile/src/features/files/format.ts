/** 1536 -> "2 KB"; 5242880 -> "5.0 MB" (as the PWA's size()). */
export function fileSize(b: number): string {
  return b < 1024 ? `${b} B` : b < 1048576 ? `${Math.round(b / 1024)} KB` : b < 1073741824 ? `${(b / 1048576).toFixed(b < 10485760 ? 1 : 0)} MB` : `${(b / 1073741824).toFixed(1)} GB`;
}
/** The folder path for a query: only letters, digits, _ - and /. */
export function cleanFolder(f: string): string { return f.replace(/[^a-z0-9_/-]/g, ''); }
export const FIXED_AR: Record<string, string> = { 'Face photos': 'صور الوجوه', 'No partner': 'بدون شريك', General: 'العام' };
export const folderQuery = (f: string) => (f ? `files?folder=${encodeURIComponent(f).replace(/%2F/g, '/')}` : 'files');
