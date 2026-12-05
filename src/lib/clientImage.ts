/**
 * Client-side image compression helper so uploaded photos stay fast, crisp,
 * and well within serverless JSON / Upstash Redis payload limits.
 */

export async function compressImageForUpload(
  file: File,
  maxWidth = 1600,
  quality = 0.84
): Promise<{ base64: string; mimeType: string; filename: string }> {
  const baseName = (file.name || 'photo').replace(/\.[^.]+$/, '');
  const normalizedJpgName = `${baseName}.jpg`;

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image decode failed'));
        el.src = objectUrl;
      });

      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const targetWidth = Math.max(1, Math.round(img.width * scale));
      const targetHeight = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = dataUrl.split(',')[1] || '';
        if (base64) {
          return {
            base64,
            mimeType: 'image/jpeg',
            filename: normalizedJpgName,
          };
        }
      }
    } catch {
      // Fall back to FileReader below
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const match = result.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        reject(new Error('Unable to read image file'));
        return;
      }
      resolve({
        mimeType: match[1] || file.type || 'image/jpeg',
        base64: match[2],
        filename: file.name || normalizedJpgName,
      });
    };
    reader.onerror = () => reject(new Error('Unable to read image file'));
    reader.readAsDataURL(file);
  });
}

