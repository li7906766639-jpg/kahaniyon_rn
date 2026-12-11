import React, { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

import { makeQR } from '../data/qr';

/// UPI wala QR code (index.html ke qr generator se).
export function QrCode({ text, size }: { text: string; size: number }) {
  const m = useMemo<boolean[][] | null>(() => {
    try {
      return makeQR(text) as boolean[][];
    } catch (e) {
      return null;
    }
  }, [text]);
  if (!m) return null;
  const n = m.length;
  const q = 4;
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (m[r][c]) d += 'M' + (c + q) + ' ' + (r + q) + 'h1v1h-1z';
    }
  }
  const t = n + q * 2;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${t} ${t}`}>
      <Rect x={0} y={0} width={t} height={t} fill="#ffffff" />
      <Path d={d} fill="#000000" />
    </Svg>
  );
}
