// Verifies the supplied GiveTime icons: shape, alpha, white-only outline, and byte equality across packages.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const expect = (cond, message) => {
  if (!cond) failures.push(message);
};

function decodePng(buffer) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!buffer.subarray(0, 8).equals(signature)) throw new Error('not a PNG');
  let offset = 8;
  let header;
  const data = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const body = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      header = { width: body.readUInt32BE(0), height: body.readUInt32BE(4), depth: body[8], colorType: body[9], interlace: body[12] };
    } else if (type === 'IDAT') data.push(body);
    offset += 12 + length;
  }
  if (!header || header.depth !== 8 || header.colorType !== 6 || header.interlace !== 0) {
    throw new Error(`expected 8-bit non-interlaced RGBA, found ${JSON.stringify(header)}`);
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = header.width * 4;
  const pixels = Buffer.alloc(stride * header.height);
  for (let y = 0; y < header.height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? pixels[y * stride + x - 4] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const upLeft = y > 0 && x >= 4 ? pixels[(y - 1) * stride + x - 4] : 0;
      let value = line[x];
      if (filter === 1) value += left;
      else if (filter === 2) value += up;
      else if (filter === 3) value += (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        value += pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
      }
      pixels[y * stride + x] = value & 0xff;
    }
  }
  return { ...header, pixels };
}

const sha = (buffer) => createHash('sha256').update(buffer).digest('hex');
const packages = ['copilot', 'givetime-plugin'].filter((dir) => existsSync(join(root, dir, 'color.png')));

for (const dir of packages) {
  try {
    const color = decodePng(readFileSync(join(root, dir, 'color.png')));
    expect(color.width === 192 && color.height === 192, `${dir}/color.png must be 192x192, found ${color.width}x${color.height}`);
    expect(color.pixels[3] === 0, `${dir}/color.png must have a transparent corner`);

    const outline = decodePng(readFileSync(join(root, dir, 'outline.png')));
    expect(outline.width === 32 && outline.height === 32, `${dir}/outline.png must be 32x32, found ${outline.width}x${outline.height}`);
    let opaque = 0;
    for (let i = 0; i < outline.pixels.length; i += 4) {
      const [r, g, b, a] = outline.pixels.subarray(i, i + 4);
      if (a > 0) {
        opaque++;
        expect(r === 255 && g === 255 && b === 255, `${dir}/outline.png has a non-white visible pixel at index ${i / 4}`);
      }
    }
    expect(opaque > 0, `${dir}/outline.png has no visible pixels`);
  } catch (error) {
    failures.push(`${dir}: ${error.message}`);
  }
}

if (packages.length === 2) {
  for (const file of ['color.png', 'outline.png']) {
    expect(
      sha(readFileSync(join(root, 'copilot', file))) === sha(readFileSync(join(root, 'givetime-plugin', file))),
      `${file} differs between copilot/ and givetime-plugin/`
    );
  }
}
expect(packages.includes('copilot'), 'copilot/ icons are missing');

if (failures.length) {
  console.error(`check:icons FAILED (${failures.length})`);
  for (const f of failures.slice(0, 20)) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`check:icons OK (${packages.join(', ')})`);
