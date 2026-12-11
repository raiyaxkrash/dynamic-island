// Минималистичный автономный генератор QR-кодов (ISO/IEC 18004, Byte mode, EC Level L, версии 1–6)
// без внешних библиотек — работает в строгом CSP для локальной передачи файлов по Wi-Fi.
(() => {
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
  const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]);

  function rsGenerator(deg) {
    let poly = [1];
    for (let i = 0; i < deg; i++) {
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

  function rsEncode(data, ecLen) {
    const gen = rsGenerator(ecLen);
    const rem = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      rem.copyWithin(0, 1);
      rem[ecLen - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return rem;
  }

  // Версии 1..6 (EC Level L): [version, size, totalDataBytes, ecBytesPerBlock, blocks, alignCoords]
  const VERSIONS = [
    [1, 21, 19, 7, 1, []],
    [2, 25, 34, 10, 1, [6, 18]],
    [3, 29, 55, 15, 1, [6, 22]],
    [4, 33, 80, 20, 1, [6, 26]],
    [5, 37, 108, 26, 1, [6, 30]],
    [6, 41, 136, 18, 2, [6, 34]],
  ];

  // Форматные слова для EC Level L (01) и масок 0..7 (уже с XOR 0x5412).
  const FORMAT_BITS_L = [0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976];

  function encodeQr(text) {
    const bytes = new TextEncoder().encode(text);
    const spec = VERSIONS.find((v) => bytes.length + 2 <= v[2]);
    if (!spec) return null;
    const [, size, totalData, ecPerBlock, blocks, align] = spec;

    // 1. Поток бит: mode 0100 (Byte), длина (8 бит для v1..v6), байты, терминатор, паддинг.
    const bits = [];
    const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);
    pushBits(0, Math.min(4, totalData * 8 - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      codewords.push(b);
    }
    const padBytes = [0xec, 0x11];
    for (let i = 0; codewords.length < totalData; i++) codewords.push(padBytes[i & 1]);

    // 2. Разбиение на блоки и перемежение с кодами Рида–Соломона.
    const blockDataLen = Math.floor(totalData / blocks);
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < blocks; b++) {
      const slice = codewords.slice(b * blockDataLen, (b + 1) * blockDataLen);
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, ecPerBlock));
    }
    const stream = [];
    for (let i = 0; i < blockDataLen; i++) for (let b = 0; b < blocks; b++) stream.push(dataBlocks[b][i]);
    for (let i = 0; i < ecPerBlock; i++) for (let b = 0; b < blocks; b++) stream.push(ecBlocks[b][i]);

    // 3. Матрица модулей и служебная маска.
    const mod = Array.from({ length: size }, () => new Uint8Array(size));
    const func = Array.from({ length: size }, () => new Uint8Array(size));
    const setFunc = (r, c, v) => {
      if (r >= 0 && r < size && c >= 0 && c < size) { mod[r][c] = v ? 1 : 0; func[r][c] = 1; }
    };

    const drawFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const in7 = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setFunc(r0 + r, c0 + c, in7 && (border || core) ? 1 : 0);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, (i & 1) === 0 ? 1 : 0);
      setFunc(i, 6, (i & 1) === 0 ? 1 : 0);
    }

    for (const ar of align) {
      for (const ac of align) {
        if ((ar === 6 && ac === 6) || (ar === 6 && ac === size - 7) || (ar === size - 7 && ac === 6)) continue;
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            const v = Math.max(Math.abs(r), Math.abs(c)) !== 1;
            setFunc(ar + r, ac + c, v ? 1 : 0);
          }
        }
      }
    }

    // Резерв под форматную информацию и тёмный модуль.
    for (let i = 0; i < 9; i++) {
      if (i !== 6) { setFunc(8, i, 0); setFunc(i, 8, 0); }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, 0);
      setFunc(size - 1 - i, 8, 0);
    }
    setFunc(size - 8, 8, 1);

    // 4. Размещение данных зигзагом с применением маски 0: (r + c) % 2 === 0.
    let bitIdx = 0;
    const totalBits = stream.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const upward = ((right + 1) & 2) === 0;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = right - dx;
          if (func[r][c]) continue;
          let bit = 0;
          if (bitIdx < totalBits) {
            bit = (stream[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          if (((r + c) & 1) === 0) bit ^= 1;
          mod[r][c] = bit;
        }
      }
    }

    // 5. Запись форматной информации (маска 0, EC Level L).
    const fmt = FORMAT_BITS_L[0];
    for (let i = 0; i <= 5; i++) setFunc(8, i, (fmt >> (14 - i)) & 1);
    setFunc(8, 7, (fmt >> 8) & 1);
    setFunc(8, 8, (fmt >> 7) & 1);
    setFunc(7, 8, (fmt >> 6) & 1);
    for (let i = 9; i < 15; i++) setFunc(14 - i, 8, (fmt >> (14 - i)) & 1);
    for (let i = 0; i < 8; i++) setFunc(8, size - 1 - i, (fmt >> i) & 1);
    for (let i = 8; i < 15; i++) setFunc(size - 15 + i, 8, (fmt >> i) & 1);

    return { size, mod };
  }

  function toSvg(text) {
    const qr = encodeQr(text);
    if (!qr) return '';
    const { size, mod } = qr;
    const pad = 2;
    const total = size + pad * 2;
    let d = '';
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (mod[r][c]) d += `M${c + pad},${r + pad}h1v1h-1z`;
      }
    }
    return `<svg viewBox="0 0 ${total} ${total}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${d}" fill="#0c0c0e"/></svg>`;
  }

  window.DI_QR = { encodeQr, toSvg };
})();
