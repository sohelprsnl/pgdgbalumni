/** Writes a ZIP archive without any library. Excel (.xlsx) and Word (.docx) files are such archives. */
const enc = new TextEncoder();

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (bytes) => { let c = 0xffffffff; for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** Browsers without this feature get a larger file with the same contents. */
async function deflate(bytes) {
  try {
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  } catch { return null; }
}

/** files: [[path, text or bytes]] */
export async function zip(files, type) {
  const parts = [], directory = [];
  let offset = 0;
  const record = (size, write) => { const v = new DataView(new ArrayBuffer(size)); write(v); return new Uint8Array(v.buffer); };
  for (const [name, content] of files) {
    const raw = typeof content === 'string' ? enc.encode(content) : content, small = await deflate(raw), data = small || raw, path = enc.encode(name);
    // The same 26 bytes appear in the file header and in the directory. 0x21 is 1 January 1980, the earliest date a ZIP knows.
    const common = (v, at) => [[0, 20], [2, 0x0800], [4, small ? 8 : 0], [6, 0], [8, 0x21]].forEach(([o, n]) => v.setUint16(at + o, n, true)) || [[10, crc32(raw)], [14, data.length], [18, raw.length]].forEach(([o, n]) => v.setUint32(at + o, n, true)) || v.setUint16(at + 22, path.length, true);
    const head = record(30, (v) => { v.setUint32(0, 0x04034b50, true); common(v, 4); });
    const entry = record(46, (v) => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); common(v, 6); v.setUint32(42, offset, true); });
    parts.push(head, path, data);
    directory.push(entry, path);
    offset += head.length + path.length + data.length;
  }
  const size = directory.reduce((n, p) => n + p.length, 0);
  const end = record(22, (v) => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, offset, true); });
  return new Blob([...parts, ...directory, end], { type });
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
/** Text for XML. Control characters are not allowed there, and an Excel cell holds at most 32,767 characters. */
export const xml = (v) => String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').slice(0, 32000).replace(/[&<>"]/g, (c) => ESC[c]);
export const PART = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
