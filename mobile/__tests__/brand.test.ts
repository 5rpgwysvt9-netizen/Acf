import { applyBrand, cleanBrand, inkFor, lum, mix, pickLang, textTint, brandLogo } from '../src/ui/brand';
import { color } from '../src/ui/theme';
import { dateOnly, money, setLang, t } from '../src/i18n';

afterEach(() => { applyBrand(null); setLang('en'); });

describe('ink on the accent (the web inkFor rule)', () => {
  it('automatic: near-black on light colours, white on dark ones (luminance 0.179)', () => {
    expect(inkFor('#9acd32', 'auto')).toBe('#121212');
    expect(inkFor('#e6ea1c', 'auto')).toBe('#121212');
    expect(inkFor('#1a3d7c', 'auto')).toBe('#ffffff');
    expect(inkFor('#000000')).toBe('#ffffff');
  });
  it('Black and White choices win over the colour', () => {
    expect(inkFor('#1a3d7c', 'dark')).toBe('#121212');
    expect(inkFor('#ffff00', 'light')).toBe('#ffffff');
  });
});

describe('branding from the server', () => {
  it('takes only known fields with sane values', () => {
    const b = cleanBrand({ accent: '#E6EA1C', ink: 'weird', currency: 'PHP', date_format: 'numeric', languages: ['en', 'xx'], default_lang: 'fr', logo: 'javascript:alert(1)', name_en: '  Foundation  ' })!;
    expect(b.accent).toBe('#e6ea1c');
    expect(b.ink).toBe('auto');
    expect(b.currency).toBe('PHP');
    expect(b.languages).toEqual(['en']);
    expect(b.default_lang).toBeUndefined();
    expect(b.logo).toBeNull();
    expect(b.name_en).toBe('Foundation');
    expect(cleanBrand({ accent: 'red', logo: '//other.example/x.png' })).toMatchObject({ accent: undefined, logo: null });
    expect(cleanBrand(null)).toBeNull();
  });

  it('puts the accent on the whole app exactly as chosen, and the built-in look back without one', () => {
    const lime = color.lime;
    applyBrand(cleanBrand({ accent: '#1a3d7c', ink: 'auto' }));
    expect(color.lime).toBe('#1a3d7c');
    expect(color.onAccent).toBe('#ffffff');
    applyBrand(cleanBrand({ accent: '#1a3d7c', ink: 'dark' }));
    expect(color.onAccent).toBe('#121212');
    applyBrand(null);
    expect(color.lime).toBe(lime);
    expect(color.onAccent).toBe('#121212');
  });

  it('small text in the accent family stays readable on white (4.5 : 1)', () => {
    for (const h of ['#e6ea1c', '#ffff00', '#9acd32', '#ff9900', '#00ffff']) {
      const c = textTint(h);
      expect((1.05) / (lum(c) + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
  });

  it('languages: the person’s choice when it is on, else the default, else the first one on', () => {
    applyBrand(cleanBrand({ languages: ['ar'], default_lang: 'ar' }));
    expect(pickLang('en')).toBe('ar');
    applyBrand(cleanBrand({ languages: ['en', 'ar'], default_lang: 'ar' }));
    expect(pickLang(null)).toBe('ar');
    expect(pickLang('en')).toBe('en');
    applyBrand(null);
    expect(pickLang(null)).toBe('en');
  });

  it('name, currency and date format reach the text', () => {
    applyBrand(cleanBrand({ name_en: 'Demo Foundation', name_ar: 'مؤسسة تجريبية', currency: 'PHP', date_format: 'numeric' }));
    expect(t('brand')).toBe('Demo Foundation');
    expect(money(1234)).toBe('PHP 1,234');
    expect(dateOnly('2026-11-03')).toBe('03/11/2026');
    setLang('ar');
    expect(t('brand')).toBe('مؤسسة تجريبية');
    setLang('en');
    applyBrand(null);
    expect(money(5)).toBe('AED 5');
    expect(dateOnly('2026-11-03')).toBe('3 Nov 2026');
  });

  it('a logo path from the server is made a full address', () => {
    applyBrand(cleanBrand({ logo: '/server/storage/brand/logo.png' }));
    expect(brandLogo('https://example.org/server/api/')).toBe('https://example.org/server/storage/brand/logo.png');
    applyBrand(null);
    expect(brandLogo('https://example.org/server/api/')).toBeNull();
  });
});
