import * as THREE from 'three';

/**
 * Checks whether the current browser environment supports WebGL rendering.
 */
export function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * Wraps plain text into lines that fit within maxWidth on a 2D canvas context.
 */
export function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 12
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

/**
 * Loads an image into a Three.js Texture with graceful fallback if CORS blocks it.
 */
export function loadSafeCoverTexture(
  url: string | undefined,
  fallbackTitle: string,
  fallbackAuthor: string
): Promise<THREE.Texture> {
  return new Promise((resolve) => {
    const createProceduralTexture = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 768;
      const ctx = canvas.getContext('2d')!;

      const grad = ctx.createLinearGradient(0, 0, 512, 768);
      grad.addColorStop(0, '#1a2340');
      grad.addColorStop(0.5, '#0f1529');
      grad.addColorStop(1, '#1e1b38');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 768);

      // Ornate moonlight-silver border frame
      ctx.strokeStyle = '#a5b4fc';
      ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, 464, 720);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(36, 36, 440, 696);

      // Center emblem circle
      ctx.beginPath();
      ctx.arc(256, 420, 88, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(249, 168, 212, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#e0e7ff';
      ctx.textAlign = 'center';
      ctx.font = '600 36px Georgia, serif';
      const titleLines = wrapCanvasText(ctx, fallbackTitle.toUpperCase(), 380, 4);
      titleLines.forEach((line, i) => {
        ctx.fillText(line, 256, 175 + i * 44);
      });

      ctx.fillStyle = 'rgba(251, 207, 232, 0.8)';
      ctx.font = '500 20px Georgia, serif';
      ctx.fillText(fallbackAuthor, 256, 665);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      resolve(tex);
    };

    if (!url) {
      createProceduralTexture();
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 768;
      const ctx = canvas.getContext('2d')!;

      // Cover image fit
      const scale = Math.max(512 / img.width, 768 / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (512 - w) / 2, (768 - h) / 2, w, h);

      // Subtle indigo top/bottom gradient + silver-pearl border filigree
      const overlay = ctx.createLinearGradient(0, 0, 0, 768);
      overlay.addColorStop(0, 'rgba(14, 19, 34, 0.3)');
      overlay.addColorStop(0.3, 'rgba(14, 19, 34, 0)');
      overlay.addColorStop(0.75, 'rgba(14, 19, 34, 0.15)');
      overlay.addColorStop(1, 'rgba(14, 19, 34, 0.72)');
      ctx.fillStyle = overlay;
      ctx.fillRect(0, 0, 512, 768);

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 3;
      ctx.strokeRect(20, 20, 472, 728);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = 4;
      resolve(tex);
    };
    img.onerror = createProceduralTexture;
    img.src = url;
  });
}
