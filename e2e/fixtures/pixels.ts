import type { Page } from '@playwright/test';

/** Spread of brightness (0–255) over a PNG screenshot; near 0 means a blank, single-colour image. Decoded in a scratch page, so no image library is needed. */
export async function lumaStdDev(page: Page, png: Buffer): Promise<number> {
  const scratch = await page.context().newPage();
  try {
    return await scratch.evaluate(async src => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0);
      const px = g.getImageData(0, 0, c.width, c.height).data;
      let sum = 0, sq = 0;
      const n = px.length / 4;
      for (let i = 0; i < px.length; i += 4) {
        const y = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
        sum += y; sq += y * y;
      }
      const mean = sum / n;
      return Math.sqrt(Math.max(0, sq / n - mean * mean));
    }, 'data:image/png;base64,' + png.toString('base64'));
  } finally {
    await scratch.close();
  }
}
