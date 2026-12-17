import type { Page } from '@playwright/test';

/** After a course jump the verge builds one nearby chunk per frame. A timer alone can expire
 *  before the grass appears on a busy GPU. Keep the existing minimum for shadows and camera motion. */
export async function settleScene(page: Page, minimumMs = 1500) {
  await page.evaluate(async ms => {
    const start = performance.now();
    for (let frame = 0; frame < 16 || performance.now() - start < ms; frame++) {
      await new Promise(requestAnimationFrame);
    }
    if (document.getElementById('lost')) throw new Error('Graphics reset during reference capture');
  }, minimumMs);
}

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

/** How many pixels differ between two PNG screenshots of the same size (any channel), decoded in a scratch page. */
export async function pixelsDiffer(page: Page, a: Buffer, b: Buffer): Promise<number> {
  const scratch = await page.context().newPage();
  try {
    return await scratch.evaluate(async ([sa, sb]) => {
      const read = async (src: string) => {
        const img = new Image(); img.src = src; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const g = c.getContext('2d')!; g.drawImage(img, 0, 0);
        return g.getImageData(0, 0, c.width, c.height).data;
      };
      const [pa, pb] = [await read(sa!), await read(sb!)];
      if (pa.length !== pb.length) return -1;
      let n = 0;
      for (let i = 0; i < pa.length; i += 4) if (pa[i] !== pb[i] || pa[i + 1] !== pb[i + 1] || pa[i + 2] !== pb[i + 2]) n++;
      return n;
    }, ['data:image/png;base64,' + a.toString('base64'), 'data:image/png;base64,' + b.toString('base64')]);
  } finally {
    await scratch.close();
  }
}
