import fs from 'fs';
import path from 'path';

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : /\.tsx$/.test(e.name) ? [path.join(dir, e.name)] : []));
}
/** The opening tag that starts at `i` (braces inside it are skipped). */
function openTag(s: string, i: number) {
  let depth = 0; let j = i;
  for (; j < s.length; j++) { const c = s[j]; if (c === '{') depth++; else if (c === '}') depth--; else if (c === '>' && depth === 0 && s[j - 1] !== '=') break; }
  return s.slice(i, j);
}

/** A screen reader must know what every touchable is and every text box is for: these checks keep new screens from forgetting. */
describe('accessibility rules in the source', () => {
  const found: { pressable: string[]; input: string[]; image: string[] } = { pressable: [], input: [], image: [] };
  for (const f of files(path.join(__dirname, '..', 'src'))) {
    const s = fs.readFileSync(f, 'utf8');
    const rel = path.relative(path.join(__dirname, '..'), f);
    for (const m of s.matchAll(/<(Pressable|TouchableOpacity|Tap)\b/g)) {
      const tag = openTag(s, m.index as number);
      if (!tag.includes('accessibilityRole')) found.pressable.push(`${rel}:${s.slice(0, m.index).split('\n').length}`);
    }
    for (const m of s.matchAll(/<TextInput\b/g)) {
      const tag = openTag(s, m.index as number);
      if (!tag.includes('accessibilityLabel') && !tag.includes('{...')) found.input.push(`${rel}:${s.slice(0, m.index).split('\n').length}`);
    }
    for (const m of s.matchAll(/<Image\b/g)) {
      const tag = openTag(s, m.index as number);
      if (!/accessibilityLabel|accessible=\{false\}|accessibilityIgnoresInvertColors|alt=/.test(tag)) found.image.push(`${rel}:${s.slice(0, m.index).split('\n').length}`);
    }
  }
  it('every Pressable says what it is (button, tab, …)', () => expect(found.pressable).toEqual([]));
  it('every text box has a label', () => expect(found.input).toEqual([]));
  it('every picture is labelled or marked as decoration', () => expect(found.image).toEqual([]));
});
