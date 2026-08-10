export function detectFileKind(file) {
  const name = file.name.toLowerCase();
  const type = (file.type || '').toLowerCase();
  if (type.includes('heic') || type.includes('heif') || name.endsWith('.heic') || name.endsWith('.heif')) {
    return 'heic';
  }
  if (type.includes('jpeg') || type.includes('jpg') || type.includes('png') || name.match(/\.(jpg|jpeg|png)$/)) {
    return 'standard';
  }
  return 'unsupported';
}

export async function convertHeicIfNeeded(file) {
  const mod = await import('heic2any');
  const convert = mod.default || mod;
  const output = await convert({
    blob: file,
    toType: 'image/jpeg',
    quality: 0.95,
  });
  const blob = Array.isArray(output) ? output[0] : output;
  if (!(blob instanceof Blob)) {
    throw new Error('HEIC conversion failed. Please try another image.');
  }
  return new File([blob], file.name.replace(/\.(heic|heif)$/i, '.jpg'), {
    type: 'image/jpeg',
  });
}

export function loadSourceImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('We could not read that image. Please try a different file.'));
    };
    image.src = url;
  });
}

export async function parseJpegOrientation(file) {
  const name = file.name.toLowerCase();
  const type = (file.type || '').toLowerCase();
  if (!type.includes('jpeg') && !name.match(/\.(jpg|jpeg)$/)) return 1;

  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) return 1;

  let offset = 2;
  while (offset + 3 < view.byteLength) {
    const marker = view.getUint16(offset, false);
    offset += 2;

    if (marker === 0xffda || marker === 0xffd9) {
      break;
    }

    const length = view.getUint16(offset, false);
    if (length < 2 || offset + length > view.byteLength) break;

    if (marker === 0xffe1) {
      const exifHeader = offset + 2;
      if (view.getUint32(exifHeader, false) !== 0x45786966 || view.getUint16(exifHeader + 4, false) !== 0x0000) {
        break;
      }

      const tiffStart = exifHeader + 6;
      const littleEndian = view.getUint16(tiffStart, false) === 0x4949;
      const getUint16 = (pos) => view.getUint16(pos, littleEndian);
      const getUint32 = (pos) => view.getUint32(pos, littleEndian);
      const firstIfd = getUint32(tiffStart + 4);
      if (firstIfd < 8) break;

      const dirStart = tiffStart + firstIfd;
      const entries = getUint16(dirStart);
      for (let i = 0; i < entries; i += 1) {
        const entry = dirStart + 2 + i * 12;
        if (entry + 12 > view.byteLength) break;
        if (getUint16(entry) === 0x0112) {
          const orientation = getUint16(entry + 8);
          if (orientation >= 1 && orientation <= 8) return orientation;
          break;
        }
      }
      break;
    }

    offset += length;
  }

  return 1;
}
