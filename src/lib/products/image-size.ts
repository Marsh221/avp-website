/**
 * Reads pixel dimensions from WebP, PNG and JPEG headers without decoding or
 * modifying the image. Returns undefined for other formats or damaged files.
 */
export function imageSize(bytes: Uint8Array): { width: number; height: number } | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (at: number, len: number) => String.fromCharCode(...bytes.subarray(at, at + len));
  try {
    // PNG: signature + IHDR
    if (bytes.length >= 24 && view.getUint32(0) === 0x89504e47 && ascii(12, 4) === "IHDR") {
      return { width: view.getUint32(16), height: view.getUint32(20) };
    }
    // WebP: RIFF....WEBP + VP8/VP8L/VP8X chunk
    if (bytes.length >= 30 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
      const chunk = ascii(12, 4);
      const u24 = (at: number) => bytes[at]! | (bytes[at + 1]! << 8) | (bytes[at + 2]! << 16);
      if (chunk === "VP8X") return { width: 1 + u24(24), height: 1 + u24(27) };
      if (chunk === "VP8 ") {
        return {
          width: view.getUint16(26, true) & 0x3fff,
          height: view.getUint16(28, true) & 0x3fff,
        };
      }
      if (chunk === "VP8L" && bytes[20] === 0x2f) {
        const b = view.getUint32(21, true);
        return { width: (b & 0x3fff) + 1, height: ((b >>> 14) & 0x3fff) + 1 };
      }
      return undefined;
    }
    // JPEG: scan markers for a start-of-frame segment
    if (bytes.length >= 4 && view.getUint16(0) === 0xffd8) {
      let at = 2;
      while (at + 9 < bytes.length) {
        if (bytes[at] !== 0xff) return undefined;
        const marker = bytes[at + 1]!;
        const length = view.getUint16(at + 2);
        const isSof =
          marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
        if (isSof) return { width: view.getUint16(at + 7), height: view.getUint16(at + 5) };
        at += 2 + length;
      }
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/** Largest print size (inches and cm) at a given DPI. */
export function printSize(width: number, height: number, dpi: number) {
  const inW = width / dpi;
  const inH = height / dpi;
  return {
    inches: `${inW.toFixed(1)} × ${inH.toFixed(1)} in`,
    cm: `${(inW * 2.54).toFixed(1)} × ${(inH * 2.54).toFixed(1)} cm`,
  };
}
