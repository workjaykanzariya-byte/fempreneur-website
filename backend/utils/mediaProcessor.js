import path from 'path';
import fs from 'fs';
import { spawn } from 'child_process';

/**
 * Generates thumbnail (400px wide) and WebP variants for uploaded images using Python Pillow if available.
 * Fails gracefully so uploads still succeed even if Pillow is absent.
 */
export const generateImageVariants = (filePath, filename) =>
  new Promise((resolve) => {
    const ext = path.extname(filename);
    const base = path.basename(filename, ext);
    const dir = path.dirname(filePath);
    const thumbName = `thumb-${base}.webp`;
    const webpName = `opt-${base}.webp`;
    const thumbPath = path.join(dir, thumbName);
    const webpPath = path.join(dir, webpName);

    const pyCode = [
      'import sys',
      'from PIL import Image',
      'src, thumb_p, webp_p = sys.argv[1], sys.argv[2], sys.argv[3]',
      'im = Image.open(src).convert("RGB")',
      'im.save(webp_p, "WEBP", quality=85)',
      'w, h = im.size',
      'nw = min(480, w)',
      'nh = max(1, int(h * (nw / max(1, w))))',
      'im.resize((nw, nh), Image.Resampling.LANCZOS).save(thumb_p, "WEBP", quality=80)',
    ].join('; ');

    const pythonBin = process.platform === 'win32' ? 'python' : 'python3';
    const child = spawn(pythonBin, ['-c', pyCode, filePath, thumbPath, webpPath]);

    child.on('close', (code) => {
      if (code === 0 && fs.existsSync(thumbPath) && fs.existsSync(webpPath)) {
        resolve({
          thumbnailUrl: `/uploads/media/${thumbName}`,
          webpUrl: `/uploads/media/${webpName}`,
        });
      } else {
        resolve({ thumbnailUrl: null, webpUrl: null });
      }
    });

    child.on('error', () => resolve({ thumbnailUrl: null, webpUrl: null }));
  });
