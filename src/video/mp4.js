// An MP4 file around a stream of H.264 samples (section 20).
//
// Hand-written because the project takes no dependencies, and because the
// subset a single silent video track needs is small: `ftyp`, a `moov` that
// describes the samples, and one `mdat` holding them. Pure — bytes in, bytes
// out — so the structure is checked in `tests/index.html` without an encoder.
//
// Four decisions, each of which a reader would otherwise have to rediscover:
//
// - **`moov` before `mdat`** ("faststart"). The file is built in memory, so
//   every sample size is known before a byte is written and putting the index
//   first costs nothing; it is what lets a player start before the whole file
//   has been read, which matters for a file that will be dragged into a browser
//   or a chat.
// - **One chunk.** Every sample goes in one run in `mdat`, so `stsc` and
//   `stco` each have exactly one entry. A chunk is a unit of *locality*, not of
//   meaning, and a file read from memory or local disk gains nothing from more.
// - **Variable sample durations** in `stts`, run-length encoded. This is what
//   makes the video quick to make: a frame that does not change is one sample
//   held for as long as it does not change, rather than thirty identical
//   samples a second (see `record.js`).
// - **No `ctts`, because there are no B-frames.** `record.js` asks for the
//   Baseline profile, which has none, and refuses an encoder whose output comes
//   back out of order rather than writing a file whose decode order is wrong.

const MOVIE_TIMESCALE = 1000;
/** 90kHz is the conventional video clock; every ms is a whole number of ticks. */
export const TRACK_TIMESCALE = 90000;

const encoder = new TextEncoder();

function u8(n) { return [n & 0xff]; }
function u16(n) { return [(n >>> 8) & 0xff, n & 0xff]; }
function u32(n) {
  if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) throw new RangeError(`not a u32: ${n}`);
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}
function fourcc(s) { return [...encoder.encode(s)]; }

/** A box: size, type, then the payload, which is a flat list of bytes and boxes. */
function box(type, ...parts) {
  // A loop rather than `push(...part)`: `stsz` holds four bytes per frame, and
  // spreading tens of thousands of arguments overflows the call stack.
  const body = [];
  for (const part of parts) for (const byte of part) body.push(byte);
  const out = [...u32(8 + body.length), ...fourcc(type)];
  for (const byte of body) out.push(byte);
  return out;
}

/** A full box: a box whose payload opens with a version byte and 24 bits of flags. */
function fullBox(type, version, flags, ...parts) {
  return box(type, [version, (flags >>> 16) & 0xff, (flags >>> 8) & 0xff, flags & 0xff], ...parts);
}

const MATRIX = [
  ...u32(0x00010000), ...u32(0), ...u32(0),
  ...u32(0), ...u32(0x00010000), ...u32(0),
  ...u32(0), ...u32(0), ...u32(0x40000000),
];

/** `[[count, delta], …]` from a list of durations: `stts`'s run-length form. */
export function runLengths(durations) {
  const runs = [];
  for (const delta of durations) {
    const last = runs.at(-1);
    if (last && last[1] === delta) last[0] += 1;
    else runs.push([1, delta]);
  }
  return runs;
}

/** Milliseconds to track ticks. */
export function msToTicks(ms) {
  return Math.round(ms * (TRACK_TIMESCALE / 1000));
}

/**
 * The file, as a list of byte arrays to hand to `new Blob(…)` (so the sample
 * data is never copied into one giant buffer on the way out).
 *
 * @param {object} options
 * @param {number} options.width   coded width in pixels
 * @param {number} options.height  coded height in pixels
 * @param {Uint8Array} options.avcC  the decoder configuration record — what
 *   WebCodecs hands back as `decoderConfig.description` for `avc: {format: 'avc'}`
 * @param {{data: Uint8Array, ticks: number, key: boolean}[]} options.samples
 *   in decode order; `ticks` is the sample's duration at `TRACK_TIMESCALE`
 * @returns {Uint8Array[]}
 */
export function mp4Parts({ width, height, avcC, samples }) {
  if (!samples.length) throw new Error('A video needs at least one frame.');
  if (!samples[0].key) throw new Error('The first frame of a video has to be a key frame.');
  const ticks = samples.reduce((sum, sample) => sum + sample.ticks, 0);
  const movieDuration = Math.round(ticks * MOVIE_TIMESCALE / TRACK_TIMESCALE);
  const dataBytes = samples.reduce((sum, sample) => sum + sample.data.byteLength, 0);

  const ftyp = box('ftyp', fourcc('isom'), u32(0x200), fourcc('isom'), fourcc('iso2'),
    fourcc('avc1'), fourcc('mp41'));

  const avc1 = box('avc1',
    [0, 0, 0, 0, 0, 0], u16(1), // reserved, data_reference_index
    u16(0), u16(0), u32(0), u32(0), u32(0), // pre_defined, reserved, pre_defined[3]
    u16(width), u16(height),
    u32(0x00480000), u32(0x00480000), // 72dpi
    u32(0), u16(1), // reserved, frame_count
    new Uint8Array(32), // compressorname
    u16(0x0018), u16(0xffff), // depth, pre_defined = -1
    box('avcC', avcC),
  );

  const runs = runLengths(samples.map((sample) => sample.ticks));
  const keys = samples.flatMap((sample, index) => (sample.key ? [index + 1] : []));

  // Built twice: once with a placeholder chunk offset to learn the size of
  // `moov`, then with the real one. The offset is a fixed-width field, so the
  // size cannot change between the two.
  const buildMoov = (chunkOffset) => box('moov',
    fullBox('mvhd', 0, 0, u32(0), u32(0), u32(MOVIE_TIMESCALE), u32(movieDuration),
      u32(0x00010000), u16(0x0100), u16(0), u32(0), u32(0), MATRIX,
      new Uint8Array(24), u32(2)),
    box('trak',
      fullBox('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(movieDuration),
        u32(0), u32(0), u16(0), u16(0), u16(0), u16(0), MATRIX,
        u32(width * 0x10000), u32(height * 0x10000)),
      box('mdia',
        // Language `und`, packed as three 5-bit letters.
        fullBox('mdhd', 0, 0, u32(0), u32(0), u32(TRACK_TIMESCALE), u32(ticks), u16(0x55c4), u16(0)),
        fullBox('hdlr', 0, 0, u32(0), fourcc('vide'), u32(0), u32(0), u32(0),
          [...encoder.encode('VideoHandler'), 0]),
        box('minf',
          fullBox('vmhd', 0, 1, u16(0), u16(0), u16(0), u16(0)),
          box('dinf', fullBox('dref', 0, 0, u32(1), fullBox('url ', 0, 1))),
          box('stbl',
            fullBox('stsd', 0, 0, u32(1), avc1),
            fullBox('stts', 0, 0, u32(runs.length), runs.flatMap(([count, delta]) => [...u32(count), ...u32(delta)])),
            fullBox('stss', 0, 0, u32(keys.length), keys.flatMap((n) => u32(n))),
            fullBox('stsc', 0, 0, u32(1), u32(1), u32(samples.length), u32(1)),
            fullBox('stsz', 0, 0, u32(0), u32(samples.length), samples.flatMap((sample) => u32(sample.data.byteLength))),
            fullBox('stco', 0, 0, u32(1), u32(chunkOffset)),
          ),
        ),
      ),
    ),
  );

  const moovSize = buildMoov(0).length;
  const mdatHeader = 8;
  const chunkOffset = ftyp.length + moovSize + mdatHeader;
  if (chunkOffset + dataBytes > 0xffffffff) {
    throw new RangeError('This video is larger than 4GB, which a 32-bit MP4 cannot index.');
  }
  const moov = buildMoov(chunkOffset);
  return [
    Uint8Array.from(ftyp),
    Uint8Array.from(moov),
    Uint8Array.from([...u32(mdatHeader + dataBytes), ...fourcc('mdat')]),
    ...samples.map((sample) => sample.data),
  ];
}

/** The same file in one buffer — for tests, and for anything small. */
export function mp4Bytes(options) {
  const parts = mp4Parts(options);
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0));
  let at = 0;
  for (const part of parts) { out.set(part, at); at += part.byteLength; }
  return out;
}
