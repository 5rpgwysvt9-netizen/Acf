import React from 'react';
import Svg, { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';
import { ICONS } from './iconData';
import { color } from './theme';

const TAGS: Record<string, React.ElementType> = { path: Path, circle: Circle, rect: Rect, line: Line, polyline: Polyline, polygon: Polygon, ellipse: Ellipse };

export function parse(markup: string) {
  const out: React.ReactElement[] = [];
  const re = /<(\w+)([^>]*?)\/?>/g;
  let m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(markup))) {
    const C = TAGS[m[1]];
    if (!C) continue;
    const props: Record<string, string> = {};
    m[2].replace(/([\w-]+)="([^"]*)"/g, (_s, k: string, v: string) => { props[k.replace(/-([a-z])/g, (_x, c: string) => c.toUpperCase())] = v; return ''; });
    out.push(<C key={i++} {...props} />);
  }
  return out;
}

export function Icon({ name, size = 22, tint = color.ink, stroke = 2 }: { name: string; size?: number; tint?: string; stroke?: number }) {
  const markup = ICONS[name] ?? ICONS.dots;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={tint} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {parse(markup)}
    </Svg>
  );
}
