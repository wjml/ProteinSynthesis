/**
 * assets/js/beta/qrcode_svg.js
 * Gerador leve e 100% local (zero CDN) de QR Code padrão ISO/IEC 18004 (Modo Byte, ECC M padrão / L fallback, Versões 1–8).
 * Produz SVG vetorial escaneável por qualquer câmera para provas A4 e compartilhamento de sequências.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

// Tabela ECC Level M (15% recuperação — padrão p/ impressão A4) para Versões 1..8
const QR_VERSIONS_M = [
  null,
  { v: 1, size: 21, dataBytes: 16, ecPerBlock: 10, blockSizes: [16], align: [] },
  { v: 2, size: 25, dataBytes: 28, ecPerBlock: 16, blockSizes: [28], align: [6, 18] },
  { v: 3, size: 29, dataBytes: 44, ecPerBlock: 26, blockSizes: [44], align: [6, 22] },
  { v: 4, size: 33, dataBytes: 64, ecPerBlock: 18, blockSizes: [32, 32], align: [6, 26] },
  { v: 5, size: 37, dataBytes: 86, ecPerBlock: 24, blockSizes: [43, 43], align: [6, 30] },
  { v: 6, size: 41, dataBytes: 108, ecPerBlock: 16, blockSizes: [27, 27, 27, 27], align: [6, 34] },
  { v: 7, size: 45, dataBytes: 124, ecPerBlock: 18, blockSizes: [31, 31, 31, 31], align: [6, 22, 38] },
  { v: 8, size: 49, dataBytes: 154, ecPerBlock: 22, blockSizes: [38, 38, 39, 39], align: [6, 24, 42] }
];

// Tabela ECC Level L (7% recuperação — fallback p/ URLs longas 153–192 bytes)
const QR_VERSIONS_L = [
  null,
  { v: 1, size: 21, dataBytes: 19, ecPerBlock: 7, blockSizes: [19], align: [] },
  { v: 2, size: 25, dataBytes: 34, ecPerBlock: 10, blockSizes: [34], align: [6, 18] },
  { v: 3, size: 29, dataBytes: 55, ecPerBlock: 15, blockSizes: [55], align: [6, 22] },
  { v: 4, size: 33, dataBytes: 80, ecPerBlock: 20, blockSizes: [80], align: [6, 26] },
  { v: 5, size: 37, dataBytes: 108, ecPerBlock: 26, blockSizes: [108], align: [6, 30] },
  { v: 6, size: 41, dataBytes: 136, ecPerBlock: 18, blockSizes: [68, 68], align: [6, 34] },
  { v: 7, size: 45, dataBytes: 156, ecPerBlock: 20, blockSizes: [78, 78], align: [6, 22, 38] },
  { v: 8, size: 49, dataBytes: 194, ecPerBlock: 24, blockSizes: [97, 97], align: [6, 24, 42] }
];

// Aritmética GF(256) com polinômio primitivo 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
}

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecCount - 1; j++) rem[j] = rem[j + 1];
    rem[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return Array.from(rem);
}

// Formatação BCH (15,5) para ECC Level L (bits 01) e Level M (bits 00) + mask (0..7) com XOR 0x5412
const FORMAT_BITS_L = [
  0x77c4, 0x72f3, 0x7daa, 0x789d,
  0x662f, 0x6318, 0x6c41, 0x6976
];
const FORMAT_BITS_M = [
  0x5412, 0x5125, 0x5e7c, 0x5b4b,
  0x45f9, 0x40ce, 0x4f97, 0x4aa0
];

// Versão BCH (18,6) para Versões 7 e 8
const VERSION_BITS = { 7: 0x07c94, 8: 0x085bc };

function encodeQrMatrix(text, { ecc = 'M' } = {}) {
  const utf8 = Array.from(new TextEncoder().encode(String(text || 'ProteinSynthesis')));
  let effEcc = ecc === 'L' ? 'L' : 'M';
  let table = effEcc === 'M' ? QR_VERSIONS_M : QR_VERSIONS_L;
  // Capacidade útil em modo Byte (4 bits modo + 8 bits len + 4 bits terminador = 2 bytes de overhead)
  let spec = table.find(s => s && (s.dataBytes - 2) >= utf8.length);
  if (!spec && effEcc === 'M') {
    effEcc = 'L';
    table = QR_VERSIONS_L;
    spec = table.find(s => s && (s.dataBytes - 2) >= utf8.length);
  }
  const bytes = spec ? utf8 : utf8.slice(0, table[8].dataBytes - 2);
  if (!spec) spec = table[8];
  const formatBits = effEcc === 'M' ? FORMAT_BITS_M : FORMAT_BITS_L;

  // 1. Fluxo de bits (Modo Byte 0100 + comprimento 8 bits + payload + terminador + padding)
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  bytes.forEach(b => pushBits(b, 8));
  const totalDataBits = spec.dataBytes * 8;
  for (let i = 0; i < 4 && bits.length < totalDataBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCw = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    dataCw.push(b);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataCw.length < spec.dataBytes) {
    dataCw.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  // 2. Divisão em blocos (suporta grupos de tamanhos distintos como V8-M) + Reed-Solomon + intercalação
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (const bLen of spec.blockSizes) {
    const slice = dataCw.slice(offset, offset + bLen);
    offset += bLen;
    dataBlocks.push(slice);
    ecBlocks.push(rsComputeEc(slice, spec.ecPerBlock));
  }
  const codewords = [];
  const maxBlockLen = Math.max(...spec.blockSizes);
  for (let i = 0; i < maxBlockLen; i++) {
    for (let b = 0; b < dataBlocks.length; b++) {
      if (i < dataBlocks[b].length) codewords.push(dataBlocks[b][i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < ecBlocks.length; b++) codewords.push(ecBlocks[b][i]);
  }

  // 3. Construção da matriz + padrões funcionais
  const N = spec.size;
  const mat = Array.from({ length: N }, () => new Int8Array(N)); // 0=branco, 1=preto
  const isFunc = Array.from({ length: N }, () => new Uint8Array(N));

  const setFunc = (r, c, dark) => {
    if (r < 0 || c < 0 || r >= N || c >= N) return;
    mat[r][c] = dark ? 1 : 0;
    isFunc[r][c] = 1;
  };

  // Finder patterns + separadores
  const placeFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || c < 0 || r >= N || c >= N) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inOuter && (onBorder || inInner));
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, N - 7);
  placeFinder(N - 7, 0);

  // Timing patterns
  for (let i = 8; i < N - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  const al = spec.align;
  for (let i = 0; i < al.length; i++) {
    for (let j = 0; j < al.length; j++) {
      const cr = al[i];
      const cc = al[j];
      const nearTopLeft = cr <= 8 && cc <= 8;
      const nearTopRight = cr <= 8 && cc >= N - 9;
      const nearBotLeft = cr >= N - 9 && cc <= 8;
      if (nearTopLeft || nearTopRight || nearBotLeft) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(cr + dr, cc + dc, dark);
        }
      }
    }
  }

  // Reserva áreas de formato + dark module
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) { setFunc(8, i, false); setFunc(i, 8, false); }
  }
  for (let i = 0; i < 8; i++) setFunc(8, N - 1 - i, false);
  for (let i = 0; i < 7; i++) setFunc(N - 1 - i, 8, false);
  setFunc(N - 8, 8, true);

  // Informação de versão (V >= 7)
  if (VERSION_BITS[spec.v]) {
    const vb = VERSION_BITS[spec.v];
    for (let i = 0; i < 18; i++) {
      const bit = Boolean((vb >>> i) & 1);
      const a = Math.floor(i / 3);
      const b = N - 11 + (i % 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  // 4. Preenchimento em zigue-zague dos bits de dados + ECC
  const allBits = [];
  codewords.forEach((cw) => {
    for (let i = 7; i >= 0; i--) allBits.push((cw >>> i) & 1);
  });
  let bitIdx = 0;
  let upward = true;
  for (let col = N - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let step = 0; step < N; step++) {
      const row = upward ? (N - 1 - step) : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!isFunc[row][c]) {
          mat[row][c] = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
        }
      }
    }
    upward = !upward;
  }

  // 5. Seleção da melhor máscara (0..7) minimizando penalidade de balanceamento + sequências
  const maskFn = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (_r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
  ];

  let bestMask = 0;
  let bestScore = Infinity;
  let bestGrid = null;

  for (let m = 0; m < 8; m++) {
    const grid = mat.map((row, r) => row.map((v, c) => (isFunc[r][c] ? v : (maskFn[m](r, c) ? v ^ 1 : v))));
    // Grava bits de formato
    const fmt = formatBits[m];
    const fmtBit = (i) => (fmt >>> i) & 1;
    for (let i = 0; i <= 5; i++) grid[8][i] = fmtBit(14 - i);
    grid[8][7] = fmtBit(8);
    grid[8][8] = fmtBit(7);
    grid[7][8] = fmtBit(6);
    for (let i = 0; i <= 5; i++) grid[5 - i][8] = fmtBit(5 - i);
    for (let i = 0; i < 8; i++) grid[8][N - 1 - i] = fmtBit(i);
    for (let i = 0; i < 7; i++) grid[N - 1 - i][8] = fmtBit(14 - i);

    let darkCount = 0;
    let runPen = 0;
    for (let r = 0; r < N; r++) {
      let run = 1;
      for (let c = 0; c < N; c++) {
        if (grid[r][c]) darkCount++;
        if (c > 0 && grid[r][c] === grid[r][c - 1]) {
          run++;
          if (run === 5) runPen += 3;
          else if (run > 5) runPen += 1;
        } else {
          run = 1;
        }
      }
    }
    const ratioPen = Math.abs(Math.round((darkCount * 100) / (N * N)) - 50) * 2;
    const score = runPen + ratioPen;
    if (score < bestScore) {
      bestScore = score;
      bestMask = m;
      bestGrid = grid;
    }
  }

  return { size: N, version: spec.v, ecc: effEcc, mask: bestMask, grid: bestGrid };
}

export function renderQrCodeSvg(text, { px = 96, quiet = 4, ecc = 'M', ariaLabel = 'QR Code de acesso rápido' } = {}) {
  const { size, grid } = encodeQrMatrix(text, { ecc });
  const total = size + quiet * 2;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${total} ${total}`);
  svg.setAttribute('width', String(px));
  svg.setAttribute('height', String(px));
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', ariaLabel);
  svg.setAttribute('shape-rendering', 'crispEdges');

  const bg = document.createElementNS(SVG_NS, 'rect');
  bg.setAttribute('width', String(total));
  bg.setAttribute('height', String(total));
  bg.setAttribute('fill', '#ffffff');
  svg.appendChild(bg);

  let d = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c]) {
        d += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
  }
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', d);
  path.setAttribute('fill', '#111827');
  svg.appendChild(path);
  return svg;
}

export { encodeQrMatrix };
