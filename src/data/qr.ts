// @ts-nocheck
/* QR code banane ka code index.html se seedha liya gaya hai (UPI payment ka QR). */
export function makeQR(text){
  const data = Array.from(new TextEncoder().encode(text));
  const EC = [null, [10,[[1,16]]], [16,[[1,28]]], [26,[[1,44]]], [18,[[2,32]]], [24,[[2,43]]], [16,[[4,27]]], [18,[[4,31]]], [22,[[2,38],[2,39]]], [22,[[3,36],[2,37]]], [26,[[4,43],[1,44]]]];
  const ALIGN = [null, [], [6,18], [6,22], [6,26], [6,30], [6,34], [6,22,38], [6,24,42], [6,26,46], [6,28,50]];
  let ver = 0;
  for(let v = 1; v <= 10; v++){
    const cap = EC[v][1].reduce((a, g) => a + g[0] * g[1], 0);
    if(4 + (v < 10 ? 8 : 16) + data.length * 8 <= cap * 8){ ver = v; break; }
  }
  if(!ver) return null;
  const ecLen = EC[ver][0], groups = EC[ver][1];
  const totalData = groups.reduce((a, g) => a + g[0] * g[1], 0);
  const bb = [];
  const put = (val, len) => { for(let i = len - 1; i >= 0; i--) bb.push((val >>> i) & 1); };
  put(4, 4); put(data.length, ver < 10 ? 8 : 16); data.forEach(b => put(b, 8));
  put(0, Math.min(4, totalData * 8 - bb.length));
  while(bb.length % 8) bb.push(0);
  for(let pad = 0xEC; bb.length < totalData * 8; pad = pad === 0xEC ? 0x11 : 0xEC) put(pad, 8);
  const cw = []; for(let i = 0; i < bb.length; i += 8) cw.push(parseInt(bb.slice(i, i + 8).join(''), 2));
  const exp = new Array(512), lg = new Array(256); let x = 1;
  for(let i = 0; i < 255; i++){ exp[i] = x; lg[x] = i; x <<= 1; if(x & 256) x ^= 0x11D; }
  for(let i = 255; i < 512; i++) exp[i] = exp[i - 255];
  const mul = (a, b) => (a && b) ? exp[lg[a] + lg[b]] : 0;
  let gen = [1];
  for(let i = 0; i < ecLen; i++){ const ng = new Array(gen.length + 1).fill(0); for(let j = 0; j < gen.length; j++){ ng[j] ^= gen[j]; ng[j + 1] ^= mul(gen[j], exp[i]); } gen = ng; }
  const rs = block => { const res = new Array(ecLen).fill(0); for(const b of block){ const f = b ^ res[0]; res.shift(); res.push(0); if(f) for(let j = 0; j < ecLen; j++) res[j] ^= mul(gen[j + 1], f); } return res; };
  const blocks = []; let pos = 0;
  groups.forEach(g => { for(let i = 0; i < g[0]; i++){ blocks.push(cw.slice(pos, pos + g[1])); pos += g[1]; } });
  const ecs = blocks.map(rs), out = [];
  const maxLen = Math.max.apply(null, blocks.map(b => b.length));
  for(let i = 0; i < maxLen; i++) blocks.forEach(b => { if(i < b.length) out.push(b[i]); });
  for(let i = 0; i < ecLen; i++) ecs.forEach(e => out.push(e[i]));
  const bits = [];
  out.forEach(b => { for(let i = 7; i >= 0; i--) bits.push((b >> i) & 1); });
  const N = 17 + 4 * ver;
  const base = Array.from({length: N}, () => new Array(N).fill(false));
  const res = Array.from({length: N}, () => new Array(N).fill(false));
  const setM = (r, c, v) => { base[r][c] = v; res[r][c] = true; };
  const finder = (r0, c0) => { for(let r = -1; r <= 7; r++) for(let c = -1; c <= 7; c++){ const rr = r0 + r, cc = c0 + c; if(rr < 0 || rr >= N || cc < 0 || cc >= N) continue; setM(rr, cc, (r >= 0 && r <= 6 && (c === 0 || c === 6)) || (c >= 0 && c <= 6 && (r === 0 || r === 6)) || (r >= 2 && r <= 4 && c >= 2 && c <= 4)); } };
  finder(0, 0); finder(0, N - 7); finder(N - 7, 0);
  for(let i = 8; i < N - 8; i++){ setM(6, i, i % 2 === 0); setM(i, 6, i % 2 === 0); }
  const ap = ALIGN[ver], last = N - 7;
  ap.forEach(r => ap.forEach(c => { if((r === 6 && c === 6) || (r === 6 && c === last) || (r === last && c === 6)) return; for(let dr = -2; dr <= 2; dr++) for(let dc = -2; dc <= 2; dc++) setM(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1); }));
  for(let i = 0; i < 9; i++){ if(!res[8][i]) setM(8, i, false); if(!res[i][8]) setM(i, 8, false); }
  for(let i = 0; i < 8; i++){ if(!res[8][N - 1 - i]) setM(8, N - 1 - i, false); if(!res[N - 1 - i][8]) setM(N - 1 - i, 8, false); }
  setM(N - 8, 8, true);
  if(ver >= 7){
    let rem = ver; for(let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
    const vb = (ver << 12) | rem;
    for(let i = 0; i < 18; i++){ const v = ((vb >>> i) & 1) === 1, a = N - 11 + (i % 3), b = Math.floor(i / 3); setM(b, a, v); setM(a, b, v); }
  }
  const dpos = [];
  let up = true;
  for(let col = N - 1; col > 0; col -= 2){
    if(col === 6) col--;
    for(let i = 0; i < N; i++){ const r = up ? N - 1 - i : i; for(let dc = 0; dc < 2; dc++){ const c = col - dc; if(!res[r][c]) dpos.push([r, c]); } }
    up = !up;
  }
  const MASK = [(r, c) => (r + c) % 2 === 0, (r, c) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => (r * c) % 2 + (r * c) % 3 === 0, (r, c) => ((r * c) % 2 + (r * c) % 3) % 2 === 0, (r, c) => ((r + c) % 2 + (r * c) % 3) % 2 === 0];
  const build = mask => {
    const m = base.map(r => r.slice());
    dpos.forEach((p, i) => { let v = i < bits.length ? bits[i] === 1 : false; if(MASK[mask](p[0], p[1])) v = !v; m[p[0]][p[1]] = v; });
    const d = mask; let r10 = d << 10;
    for(let i = 14; i >= 10; i--) if((r10 >>> i) & 1) r10 ^= 0x537 << (i - 10);
    const f = ((d << 10) | r10) ^ 0x5412, bit = i => ((f >>> i) & 1) === 1;
    for(let i = 0; i <= 5; i++) m[i][8] = bit(i);
    m[7][8] = bit(6); m[8][8] = bit(7); m[8][7] = bit(8);
    for(let i = 9; i < 15; i++) m[8][14 - i] = bit(i);
    for(let i = 0; i < 8; i++) m[8][N - 1 - i] = bit(i);
    for(let i = 8; i < 15; i++) m[N - 15 + i][8] = bit(i);
    m[N - 8][8] = true;
    return m;
  };
  const penalty = m => {
    let p = 0, dark = 0;
    for(let r = 0; r < N; r++){
      for(let pass = 0; pass < 2; pass++){
        let run = 1;
        for(let i = 1; i < N; i++){
          const a = pass ? m[i][r] : m[r][i], b = pass ? m[i - 1][r] : m[r][i - 1];
          if(a === b){ run++; if(run === 5) p += 3; else if(run > 5) p++; } else run = 1;
        }
        for(let i = 0; i + 11 <= N; i++){
          const w = []; for(let k = 0; k < 11; k++) w.push((pass ? m[i + k][r] : m[r][i + k]) ? 1 : 0);
          const s = w.join('');
          if(s === '10111010000' || s === '00001011101') p += 40;
        }
      }
      for(let c = 0; c < N; c++) if(m[r][c]) dark++;
    }
    for(let r = 0; r < N - 1; r++) for(let c = 0; c < N - 1; c++){ const v = m[r][c]; if(v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) p += 3; }
    p += (Math.ceil(Math.abs(dark * 20 - N * N * 10) / (N * N)) - 1) * 10;
    return p;
  };
  let best = null, bestP = Infinity;
  for(let mk = 0; mk < 8; mk++){ const m = build(mk), p = penalty(m); if(p < bestP){ bestP = p; best = m; } }
  return best;
}
