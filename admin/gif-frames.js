// A GIF89a reader: the file in, one entry per frame out.
//
// This exists because an <img> plays a GIF and nothing else. It cannot be
// paused, started from a chosen frame, stopped part way through, or played at
// any speed but the one baked into the file -- and the noise meter on the
// tournament operations page needs all four. So the frames come out here and
// the page draws them onto a canvas itself.
//
// Hand written, with no library, for the reason zip-store.js is: this is a
// format finished in 1990 that has not moved since, the part of it we need is
// a few hundred lines, and the alternative is a dependency on a site with no
// build step and a rule against adding one.
//
// WHAT COMES OUT IS THE FILE'S OWN FRAMES, NOT FINISHED PICTURES. A GIF frame
// is a patch: a rectangle somewhere on the canvas, in its own palette, often
// with holes in it, and reading one means painting it over whatever the
// frames before it left behind. Compositing is the caller's job, which is what
// keeps this affordable -- 272 patches of palette indices are about 35MB,
// where 272 finished 480x270 pictures would be 141MB of RGBA and would be
// asking a television stick to hold all of it at once.

// One LZW stream, decompressed.
//
// The dictionary is three flat arrays rather than a map of strings: a code
// expands by walking its prefix chain backwards onto a stack and reading the
// stack off in reverse, so nothing is concatenated and nothing is allocated
// per pixel. This is the shape every GIF reader uses and it is worth keeping.
function lzwDecode(data, minCodeSize, pixelCount) {
  const MAX = 4096;                 // 12 bits is the format's ceiling
  const prefix = new Int32Array(MAX);
  const suffix = new Uint8Array(MAX);
  const stack = new Uint8Array(MAX + 1);
  const out = new Uint8Array(pixelCount);

  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;

  let codeSize = minCodeSize + 1;
  let codeMask = (1 << codeSize) - 1;
  let available = clearCode + 2;

  for (let i = 0; i < clearCode; i += 1) suffix[i] = i;

  let datum = 0;      // the bit accumulator
  let bits = 0;       // how many bits are in it
  let read = 0;       // where we are in the compressed bytes
  let top = 0;        // how deep the expansion stack is
  let written = 0;
  let previous = -1;
  let first = 0;

  while (written < pixelCount) {
    if (top === 0) {
      // Codes are packed least significant bit first and straddle byte
      // boundaries, so they are read out of an accumulator rather than
      // off the array.
      while (bits < codeSize) {
        if (read >= data.length) return out;   // truncated: keep what we have
        datum |= data[read] << bits;
        read += 1;
        bits += 8;
      }
      const code = datum & codeMask;
      datum >>= codeSize;
      bits -= codeSize;

      if (code === endCode) return out;
      if (code === clearCode) {
        codeSize = minCodeSize + 1;
        codeMask = (1 << codeSize) - 1;
        available = clearCode + 2;
        previous = -1;
        continue;
      }
      if (previous === -1) {
        out[written] = suffix[code];
        written += 1;
        previous = code;
        first = code;
        continue;
      }

      // The one subtle case in the format: a code that has not been defined
      // yet is always the previous sequence plus its own first byte, which
      // the encoder is allowed to emit one step before the decoder would
      // have learned it.
      let walk = code;
      if (code >= available) {
        stack[top] = first;
        top += 1;
        walk = previous;
      }
      while (walk >= clearCode) {
        stack[top] = suffix[walk];
        top += 1;
        walk = prefix[walk];
      }
      first = suffix[walk];
      stack[top] = first;
      top += 1;

      if (available < MAX) {
        prefix[available] = previous;
        suffix[available] = first;
        available += 1;
        // The code width grows the moment the dictionary fills the current
        // one, and the encoder grew it at the same instant.
        if ((available & codeMask) === 0 && available < MAX) {
          codeSize += 1;
          codeMask += available;
        }
      }
      previous = code;
    }

    top -= 1;
    out[written] = stack[top];
    written += 1;
  }

  return out;
}

// Interlaced rows arrive in four passes rather than top to bottom. No GIF this
// site carries is interlaced, but a reader that quietly scrambles one is worse
// than a reader that refuses, and putting the rows back costs eight lines.
function deinterlace(pixels, width, height) {
  const out = new Uint8Array(pixels.length);
  const starts = [0, 4, 2, 1];
  const steps = [8, 8, 4, 2];
  let from = 0;
  for (let pass = 0; pass < 4; pass += 1) {
    for (let row = starts[pass]; row < height; row += steps[pass]) {
      out.set(pixels.subarray(from * width, (from + 1) * width), row * width);
      from += 1;
    }
  }
  return out;
}

/**
 * Read a GIF.
 *
 * @param {ArrayBuffer|Uint8Array} source the whole file
 * @returns {{width: number, height: number, loopCount: number|null, frames: Array}}
 *   Each frame is `{ x, y, width, height, delay, disposal, transparent,
 *   palette, pixels }`. `delay` is in milliseconds, `palette` is RGB triplets,
 *   `transparent` is a palette index or null, and `pixels` is one palette
 *   index per pixel of the frame's own rectangle -- not of the canvas.
 */
export function decodeGif(source) {
  const bytes = source instanceof Uint8Array ? source : new Uint8Array(source);
  let at = 0;

  const byte = () => bytes[at++];
  const short = () => { const v = bytes[at] | (bytes[at + 1] << 8); at += 2; return v; };
  const table = (count) => bytes.subarray(at, (at += count * 3));

  const signature = String.fromCharCode(...bytes.subarray(0, 6));
  if (signature !== 'GIF87a' && signature !== 'GIF89a') {
    throw new Error(`Not a GIF: the file begins "${signature}".`);
  }
  at = 6;

  const width = short();
  const height = short();
  const flags = byte();
  byte();                                      // background colour index
  byte();                                      // pixel aspect ratio
  const globalPalette = (flags & 0x80) ? table(2 << (flags & 7)) : null;

  // Everything long in a GIF is a chain of sub-blocks, each one a length byte
  // followed by that many bytes, ending at a zero length.
  const skipBlocks = () => { let n; while ((n = byte()) !== 0) at += n; };
  const readBlocks = () => {
    const parts = [];
    let total = 0;
    let n;
    while ((n = byte()) !== 0) {
      parts.push(bytes.subarray(at, at + n));
      total += n;
      at += n;
    }
    const joined = new Uint8Array(total);
    let into = 0;
    for (const part of parts) { joined.set(part, into); into += part.length; }
    return joined;
  };

  const frames = [];
  let loopCount = null;
  // A graphic control extension describes the frame that comes after it.
  let delay = 0;
  let disposal = 0;
  let transparent = null;

  for (;;) {
    if (at >= bytes.length) break;
    const marker = byte();

    if (marker === 0x3b) break;                // trailer: the end of the file

    if (marker === 0x21) {                     // extension
      const label = byte();
      if (label === 0xf9) {
        byte();                                // block size, always 4
        const packed = byte();
        delay = short() * 10;                  // centiseconds in the file
        const index = byte();
        byte();                                // block terminator
        disposal = (packed >> 2) & 7;
        transparent = (packed & 1) ? index : null;
      } else if (label === 0xff) {
        const size = byte();
        const name = String.fromCharCode(...bytes.subarray(at, at + 11));
        at += size;
        if (name.startsWith('NETSCAPE')) {
          byte();                              // sub-block size
          byte();                              // sub-block id
          loopCount = short();                 // 0 means forever
          byte();
        } else {
          skipBlocks();
        }
      } else {
        skipBlocks();
      }
      continue;
    }

    if (marker !== 0x2c) {
      // Not an extension, not an image, not the trailer. The file is damaged
      // from here on, and the frames already read are still good.
      break;
    }

    const x = short();
    const y = short();
    const frameWidth = short();
    const frameHeight = short();
    const packed = byte();
    const localPalette = (packed & 0x80) ? table(2 << (packed & 7)) : null;
    const interlaced = !!(packed & 0x40);

    const minCodeSize = byte();
    const compressed = readBlocks();
    let pixels = lzwDecode(compressed, minCodeSize, frameWidth * frameHeight);
    if (interlaced) pixels = deinterlace(pixels, frameWidth, frameHeight);

    const palette = localPalette || globalPalette;
    if (!palette) throw new Error('A frame has no colour table and the file has no global one.');

    frames.push({
      x,
      y,
      width: frameWidth,
      height: frameHeight,
      // Browsers have always treated 0 and 1 as "about a tenth of a second"
      // rather than as fast as possible, and a file written against that
      // behaviour looks wrong at face value.
      delay: delay > 10 ? delay : 100,
      disposal,
      transparent,
      palette,
      pixels
    });

    delay = 0;
    disposal = 0;
    transparent = null;
  }

  if (!frames.length) throw new Error('The file holds no frames.');
  return { width, height, loopCount, frames };
}
