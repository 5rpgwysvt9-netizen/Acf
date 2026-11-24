import { MemoryStore } from '../src/data/store';
import { addSaved, clearSavedList, listSaved, removeSavedEntry } from '../src/data/saved';
import { cleanFolder, fileSize, folderQuery } from '../src/features/files/format';
import { codeLetter, counterOf, draftFrom, optionLabel, reportBody, reportYears } from '../src/features/reports/report';
import { credentialsCsv } from '../src/features/orphans/AccountsSheet';

// the download helper talks to the file system and the network: both are faked here
jest.mock('expo-file-system', () => {
  const files = new Map<string, { size: number }>();
  (global as any).__mockFiles = files;
  class Directory { get exists() { return true; } create() {} delete() { files.clear(); } }
  class File {
    uri: string; name: string; size = 0;
    constructor(_dir: unknown, name: string) { this.name = name; this.uri = `file:///saved/${name}`; }
    get exists() { return files.has(this.uri); }
    create() { files.set(this.uri, { size: 0 }); }
    delete() { files.delete(this.uri); }
    writableStream() { return new WritableStream({ write: (c: Uint8Array) => { this.size += c.length; } }); }
  }
  return { Directory, File, Paths: { document: 'doc', cache: 'cache' } };
});
const mockFetch = jest.fn();
jest.mock('expo/fetch', () => ({ fetch: (...a: unknown[]) => mockFetch(...a) }));
import { downloadFile, filenameFrom, isImageName, mimeOf, safeName } from '../src/data/download';   // eslint-disable-line import/first

describe('download names', () => {
  it('uses the Arabic name the server sends (UTF-8), else the plain one, else the fallback', () => {
    expect(filenameFrom(`attachment; filename="report.pdf"; filename*=UTF-8''${encodeURIComponent('تقرير أمينة.pdf')}`, 'x.pdf')).toBe('تقرير أمينة.pdf');
    expect(filenameFrom('attachment; filename="plain.zip"', 'x.zip')).toBe('plain.zip');
    expect(filenameFrom(null, 'fallback.pdf')).toBe('fallback.pdf');
    expect(filenameFrom("attachment; filename*=UTF-8''%E0%A4%A", 'fb.pdf')).toBeTruthy();
  });
  it('a name can never leave the folder or hide', () => {
    expect(safeName('../../etc/passwd')).toBe('.._.._etc_passwd'.replace(/^\.+/, ''));
    expect(safeName('a/b\\c:d*e?.pdf')).toBe('a_b_c_d_e_.pdf');
    expect(safeName('.hidden')).toBe('hidden');
    expect(safeName('x'.repeat(300) + '.pdf').length).toBeLessThanOrEqual(120);
    expect(safeName('x'.repeat(300) + '.pdf').endsWith('.pdf')).toBe(true);
  });
  it('mime types and images', () => { expect(mimeOf('a.PDF')).toBe('application/pdf'); expect(mimeOf('a.zip')).toBe('application/zip'); expect(mimeOf('a.xyz')).toBe('application/octet-stream'); expect(isImageName('a.JPG')).toBe(true); expect(isImageName('a.pdf')).toBe(false); });
});

describe('downloadFile', () => {
  const body = () => new ReadableStream({ start(c) { c.enqueue(new Uint8Array([1, 2, 3, 4])); c.close(); } });
  const resp = (status: number, headers: Record<string, string>, text = '') => ({ ok: status < 300, status, headers: { get: (k: string) => headers[k] ?? null }, body: status < 300 ? body() : null, text: async () => text });
  beforeEach(() => { (global as any).__mockFiles.clear(); mockFetch.mockReset(); });
  it('streams to a private file with the sign-in headers and reads the part counts', async () => {
    mockFetch.mockResolvedValue(resp(200, { 'Content-Disposition': 'attachment; filename="r.zip"', 'X-Parts': '3', 'X-Count': '20' }));
    const d = await downloadFile({ uri: 'https://x/api/files/zip', headers: { Authorization: 'Bearer t' } }, { fallbackName: 'f.zip' });
    expect(d).toMatchObject({ name: 'r.zip', parts: 3, count: 20, size: 4, mime: 'application/zip' });
    expect(mockFetch.mock.calls[0][1].headers.Authorization).toBe('Bearer t');
  });
  it('POST with a body (the backup password) sends JSON', async () => {
    mockFetch.mockResolvedValue(resp(200, {}));
    await downloadFile({ uri: 'u', headers: {} }, { method: 'POST', body: { confirm_password: 'pw' }, fallbackName: 'b.zip' });
    expect(mockFetch.mock.calls[0][1]).toMatchObject({ method: 'POST', body: '{"confirm_password":"pw"}' });
    expect(mockFetch.mock.calls[0][1].headers['Content-Type']).toBe('application/json');
  });
  it('never overwrites another file', async () => {
    mockFetch.mockImplementation(async () => resp(200, { 'Content-Disposition': 'attachment; filename="same.pdf"' }));
    const a = await downloadFile({ uri: 'u', headers: {} }, { fallbackName: 'x' });
    const b = await downloadFile({ uri: 'u', headers: {} }, { fallbackName: 'x' });
    expect(a.name).toBe('same.pdf'); expect(b.name).toBe('same (1).pdf');
  });
  it('the server\'s own message when it says no, and "offline" when the network is gone', async () => {
    mockFetch.mockResolvedValue(resp(422, {}, JSON.stringify({ message: 'Wrong password.', errors: { confirm_password: ['Wrong password.'] } })));
    await expect(downloadFile({ uri: 'u', headers: {} }, { fallbackName: 'x' })).rejects.toMatchObject({ status: 422, message: 'Wrong password.' });
    mockFetch.mockResolvedValue(resp(403, {}, '<html>blocked</html>'));
    await expect(downloadFile({ uri: 'u', headers: {} }, { fallbackName: 'x' })).rejects.toMatchObject({ status: 403, message: 'The download did not work.' });
    mockFetch.mockRejectedValue(new TypeError('Network request failed'));
    await expect(downloadFile({ uri: 'u', headers: {} }, { fallbackName: 'x' })).rejects.toMatchObject({ offline: true });
  });
});

describe('saved files', () => {
  it('keeps a list, newest first, one entry per file, and clears', async () => {
    const s = new MemoryStore();
    await addSaved(s, { uri: 'a', name: 'a.pdf', at: 1, size: 1, mime: 'application/pdf' });
    await addSaved(s, { uri: 'b', name: 'b.zip', at: 2, size: 2, mime: 'application/zip' });
    await addSaved(s, { uri: 'a', name: 'a.pdf', at: 3, size: 1, mime: 'application/pdf' });
    expect((await listSaved(s)).map((x) => x.uri)).toEqual(['a', 'b']);
    await removeSavedEntry(s, 'a');
    expect((await listSaved(s)).map((x) => x.uri)).toEqual(['b']);
    await clearSavedList(s);
    expect(await listSaved(s)).toEqual([]);
  });
});

describe('files helpers', () => {
  it('sizes', () => { expect(fileSize(900)).toBe('900 B'); expect(fileSize(2048)).toBe('2 KB'); expect(fileSize(5242880)).toBe('5.0 MB'); expect(fileSize(52428800)).toBe('50 MB'); });
  it('folder paths are cleaned and encoded', () => { expect(cleanFolder('orphans/dar_al_ber/../x')).toBe('orphans/dar_al_ber//x'.replace('..', '')); expect(folderQuery('')).toBe('files'); expect(folderQuery('chat/g2')).toBe('files?folder=chat/g2'); });
});

describe('orphan report', () => {
  it('years: next, this, two before', () => expect(reportYears(new Date(2026, 5, 1))).toEqual([2027, 2026, 2025, 2024]));
  it('choices are Arabic only in Arabic, else both', () => { expect(optionLabel(['good', 'جيدة', 'Good'], 'ar')).toBe('جيدة'); expect(optionLabel(['good', 'جيدة', 'Good'], 'en')).toBe('Good · جيدة'); });
  it('a text edited by hand forgets the code the system gave it', () => {
    expect(codeLetter('changes')).toBe('x'); expect(codeLetter('comment')).toBe('c'); expect(codeLetter('message')).toBe('m');
    const d = draftFrom({ codes: 'x12|c3|m7', changes: 'a', comment: 'b', message: 'c', choices: { health: 'good' } });
    expect(d.codes).toEqual({ x: 'x12', c: 'c3', m: 'm7' });
    delete d.codes[codeLetter('comment')];
    expect(reportBody(2026, d)).toMatchObject({ year: 2026, codes: 'x12|m7', choices: { health: 'good' }, changes: 'a' });
  });
  it('only chosen choices go to the server; texts are trimmed', () => {
    const d = draftFrom({ changes: ' hi ', responsible_name: ' Mother ', choices: { health: '', stage: 'primary' } });
    expect(reportBody(2025, d)).toMatchObject({ responsible_name: 'Mother', choices: { stage: 'primary' }, changes: 'hi' });
  });
  it('counts letters and warns when a text is longer than the form', () => { expect(counterOf('abc', 10)).toMatchObject({ text: 'rp_count', n: 3, m: 10, over: false }); expect(counterOf('x'.repeat(11), 10)).toMatchObject({ text: 'rp_long', over: true }); });
});

describe('orphan accounts', () => {
  it('the credentials CSV is Excel-safe', () => {
    const csv = credentialsCsv([{ username: 'amina', password: 'Tmp-1234', name_en: '=cmd', name_ar: 'أمينة', external_no: '12', ref: 'ACF-1' }]);
    expect(csv.startsWith('﻿"Orphan number"')).toBe(true);
    expect(csv).toContain(`"'=cmd"`); expect(csv).toContain('"أمينة"'); expect(csv).toContain('"Tmp-1234"');
  });
});
