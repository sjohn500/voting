import { NOMINEE_CONSTRAINTS } from '../types/awards';

/**
 * Center-crops and compresses any uploaded image file into a consistent 3:4
 * studio portrait (360x480) guaranteed to stay under Firestore size limits.
 */
export async function cropPortraitTo3x4(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read the selected image.'));
      image.src = bitmapUrl;
    });

    const targetWidth = 360;
    const targetHeight = 480;
    const targetRatio = targetWidth / targetHeight; // 0.75 (3:4)

    const srcRatio = img.width / img.height;
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;

    if (srcRatio > targetRatio) {
      // Source is wider than 3:4 -> crop sides
      sw = Math.round(img.height * targetRatio);
      sx = Math.round((img.width - sw) / 2);
    } else {
      // Source is taller than 3:4 -> crop keeping upper-center framing for faces
      sh = Math.round(img.width / targetRatio);
      sy = Math.round((img.height - sh) * 0.25);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable.');
    }

    ctx.fillStyle = '#141417';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);

    const qualities = [0.82, 0.7, 0.56, 0.42];
    for (const quality of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= NOMINEE_CONSTRAINTS.PORTRAIT_DATA_MAX) {
        return dataUrl;
      }
    }

    throw new Error('Image is still too large after compression. Please try another photo.');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
