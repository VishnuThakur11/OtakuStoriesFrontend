'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { StudioEnvironment } from '@/components/three/StudioEnvironment';
import { VolumetricGoldDust } from '@/components/three/VolumetricGoldDust';
import { detectWebGLSupport, wrapCanvasText } from '@/lib/webgl';

export type AmbientLightingPreset = 'amber-dusk' | 'moonlit-indigo' | 'vellum-glow';

const LIGHTING_PRESETS: Record<
  AmbientLightingPreset,
  { bg: string; spot: string; fill: string; dust: string; pageBg: string; pageInk: string; pageMuted: string }
> = {
  'amber-dusk': {
    bg: '#090b10',
    spot: '#e0f2fe',
    fill: '#06b6d4',
    dust: '#67e8f9',
    pageBg: '#121624',
    pageInk: '#f1f5f9',
    pageMuted: '#94a3b8',
  },
  'moonlit-indigo': {
    bg: '#090b14',
    spot: '#ddd6fe',
    fill: '#8b5cf6',
    dust: '#c4b5fd',
    pageBg: '#131426',
    pageInk: '#f1f5f9',
    pageMuted: '#9aa3c7',
  },
  'vellum-glow': {
    bg: '#0f121c',
    spot: '#fff4e4',
    fill: '#22d3ee',
    dust: '#bae6fd',
    pageBg: '#faf6ee',
    pageInk: '#1e293b',
    pageMuted: '#64748b',
  },
};

interface SpatialReaderCanvasProps {
  novelTitle: string;
  chapterNumber: number;
  chapterTitle: string;
  leftHtml: string;
  rightHtml: string | null;
  leftPageNum: number;
  rightPageNum: number | null;
  totalPages: number;
  curvature: number; // 0..100
  lighting: AmbientLightingPreset;
  flipTrigger: { dir: 1 | -1; key: number } | null;
  onPrevPage: () => void;
  onNextPage: () => void;
}

/**
 * Renders sanitized chapter page HTML (prose, headings, quotes, and images) onto a
 * crisp high-DPI CanvasTexture for curved 3D mesh display.
 */
async function buildBookPageTexture(params: {
  html: string | null;
  novelTitle: string;
  chapterNumber: number;
  chapterTitle: string;
  pageNumber: number | null;
  totalPages: number;
  isFirstPage: boolean;
  side: 'left' | 'right';
  palette: { pageBg: string; pageInk: string; pageMuted: string };
}): Promise<THREE.CanvasTexture> {
  const width = 1024;
  const height = 1380;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Page surface fill
  ctx.fillStyle = params.palette.pageBg;
  ctx.fillRect(0, 0, width, height);

  // Subtle gold frame border
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, width - 64, height - 64);

  // Inner spine shadow gradient
  const spineGrad =
    params.side === 'left'
      ? ctx.createLinearGradient(width - 90, 0, width, 0)
      : ctx.createLinearGradient(0, 0, 90, 0);
  spineGrad.addColorStop(params.side === 'left' ? 0 : 1, 'rgba(0,0,0,0)');
  spineGrad.addColorStop(params.side === 'left' ? 1 : 0, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = spineGrad;
  ctx.fillRect(params.side === 'left' ? width - 90 : 0, 0, 90, height);

  // Running Header
  ctx.fillStyle = params.palette.pageMuted;
  ctx.font = '600 20px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(params.novelTitle.toUpperCase(), 72, 82);
  ctx.textAlign = 'right';
  ctx.fillText(`CH. ${params.chapterNumber}`, width - 72, 82);

  ctx.strokeStyle = 'rgba(212, 175, 55, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(72, 100);
  ctx.lineTo(width - 72, 100);
  ctx.stroke();

  if (!params.html) {
    ctx.fillStyle = params.palette.pageMuted;
    ctx.textAlign = 'center';
    ctx.font = 'italic 30px Georgia, serif';
    ctx.fillText(`End of Chapter ${params.chapterNumber}`, width / 2, height / 2 - 20);
    ctx.font = '500 22px Georgia, serif';
    ctx.fillText('Click here or press → for next chapter', width / 2, height / 2 + 30);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  let cursorY = 160;
  if (params.isFirstPage) {
    ctx.fillStyle = '#a5b4fc';
    ctx.textAlign = 'center';
    ctx.font = '600 22px Georgia, serif';
    ctx.fillText(`CHAPTER ${params.chapterNumber}`, width / 2, cursorY);
    cursorY += 54;

    ctx.fillStyle = params.palette.pageInk;
    ctx.font = '700 44px Georgia, serif';
    const titleLines = wrapCanvasText(ctx, params.chapterTitle, width - 160, 3);
    for (const line of titleLines) {
      ctx.fillText(line, width / 2, cursorY);
      cursorY += 54;
    }
    cursorY += 26;
  }

  // Parse HTML blocks safely
  const parser = new DOMParser();
  const doc = parser.parseFromString(params.html, 'text/html');
  const blocks = Array.from(doc.body.children);
  const contentWidth = width - 150;

  for (let bIdx = 0; bIdx < blocks.length; bIdx += 1) {
    if (cursorY > height - 130) break;
    const block = blocks[bIdx];
    const tag = block.tagName;

    // Render embedded or plate illustration
    const imgEl = tag === 'IMG' ? (block as HTMLImageElement) : block.querySelector('img');
    if (imgEl && imgEl.src) {
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const maxImgW = contentWidth;
          const maxImgH = Math.min(480, height - 160 - cursorY);
          if (maxImgH > 80) {
            const ratio = Math.min(maxImgW / img.width, maxImgH / img.height);
            const drawW = img.width * ratio;
            const drawH = img.height * ratio;
            const drawX = (width - drawW) / 2;
            ctx.drawImage(img, drawX, cursorY, drawW, drawH);
            ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
            ctx.lineWidth = 2;
            ctx.strokeRect(drawX, cursorY, drawW, drawH);
            cursorY += drawH + 34;
          }
          resolve();
        };
        img.onerror = () => resolve();
        img.src = imgEl.src;
      });
      continue;
    }

    const text = block.textContent?.trim() ?? '';
    if (!text) continue;

    if (tag === 'BLOCKQUOTE') {
      ctx.fillStyle = params.palette.pageMuted;
      ctx.font = 'italic 27px Georgia, serif';
      ctx.textAlign = 'left';
      const lines = wrapCanvasText(ctx, text, contentWidth - 40, 10);
      const startY = cursorY;
      for (const line of lines) {
        if (cursorY > height - 120) break;
        ctx.fillText(line, 106, cursorY);
        cursorY += 42;
      }
      ctx.fillStyle = '#a5b4fc';
      ctx.fillRect(80, startY - 22, 4, Math.max(24, cursorY - startY));
      cursorY += 22;
      continue;
    }

    if (tag === 'H2' || tag === 'H3' || tag === 'H4') {
      ctx.fillStyle = '#a5b4fc';
      ctx.font = '700 32px Georgia, serif';
      ctx.textAlign = 'left';
      const lines = wrapCanvasText(ctx, text, contentWidth, 3);
      for (const line of lines) {
        if (cursorY > height - 120) break;
        ctx.fillText(line, 76, cursorY);
        cursorY += 44;
      }
      cursorY += 16;
      continue;
    }

    // Standard paragraph with optional drop-cap on chapter opening
    ctx.fillStyle = params.palette.pageInk;
    ctx.font = '400 28px Georgia, serif';
    ctx.textAlign = 'left';
    const lines = wrapCanvasText(ctx, text, contentWidth, 18);
    lines.forEach((line, lineIdx) => {
      if (cursorY > height - 120) return;
      if (params.isFirstPage && bIdx === 0 && lineIdx === 0 && line.length > 1) {
        const firstChar = line[0];
        const rest = line.slice(1);
        ctx.save();
        ctx.fillStyle = '#fbcfe8';
        ctx.font = '700 58px Georgia, serif';
        ctx.fillText(firstChar, 76, cursorY + 12);
        ctx.restore();
        ctx.fillText(rest, 126, cursorY);
      } else {
        ctx.fillText(line, 76, cursorY);
      }
      cursorY += 44;
    });
    cursorY += 20;
  }

  // Footer
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(72, height - 96);
  ctx.lineTo(width - 72, height - 96);
  ctx.stroke();

  ctx.fillStyle = params.palette.pageMuted;
  ctx.font = '500 20px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(params.chapterTitle, 72, height - 60);
  if (params.pageNumber !== null) {
    ctx.textAlign = 'right';
    ctx.fillText(`${params.pageNumber} / ${params.totalPages}`, width - 72, height - 60);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Applies smooth curved-book page deformation to a PlaneGeometry.
 */
function applyPageCurvature(
  geometry: THREE.PlaneGeometry,
  width: number,
  side: 'left' | 'right',
  curvatureRatio: number
) {
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    // Normalized 0 at spine -> 1 at outer edge
    const u = side === 'right' ? (x + width / 2) / width : (width / 2 - x) / width;
    // Parabolic arch peaking around u = 0.42 + slight outer edge curl
    const zBend =
      curvatureRatio * (Math.sin(u * Math.PI) * 0.34 - (1 - u) * 0.14);
    pos.setZ(i, zBend);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

function CurvedBookSpread({
  leftTex,
  rightTex,
  curvature,
  flipTrigger,
  onPrevPage,
  onNextPage,
}: {
  leftTex: THREE.Texture | null;
  rightTex: THREE.Texture | null;
  curvature: number;
  flipTrigger: { dir: 1 | -1; key: number } | null;
  onPrevPage: () => void;
  onNextPage: () => void;
}) {
  const spreadRef = useRef<THREE.Group>(null);
  const flipLeafRef = useRef<THREE.Mesh>(null);
  const flipProgress = useRef<number>(1);
  const flipDir = useRef<1 | -1>(1);
  const lastFlipKey = useRef<number>(-1);

  const pageWidth = 2.38;
  const pageHeight = 3.22;

  const leftGeo = useMemo(() => new THREE.PlaneGeometry(pageWidth, pageHeight, 32, 12), []);
  const rightGeo = useMemo(() => new THREE.PlaneGeometry(pageWidth, pageHeight, 32, 12), []);
  const flipGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(pageWidth, pageHeight, 24, 10);
    geo.translate(pageWidth / 2, 0, 0);
    return geo;
  }, []);

  useEffect(() => {
    const ratio = curvature / 100;
    applyPageCurvature(leftGeo, pageWidth, 'left', ratio);
    applyPageCurvature(rightGeo, pageWidth, 'right', ratio);
  }, [curvature, leftGeo, rightGeo]);

  useEffect(() => {
    if (flipTrigger && flipTrigger.key !== lastFlipKey.current) {
      lastFlipKey.current = flipTrigger.key;
      flipDir.current = flipTrigger.dir;
      flipProgress.current = 0;
    }
  }, [flipTrigger]);

  useFrame((state, delta) => {
    const spread = spreadRef.current;
    if (spread) {
      spread.rotation.y = THREE.MathUtils.lerp(
        spread.rotation.y,
        state.pointer.x * 0.14,
        Math.min(1, delta * 4)
      );
      spread.rotation.x = THREE.MathUtils.lerp(
        spread.rotation.x,
        -0.06 - state.pointer.y * 0.06,
        Math.min(1, delta * 4)
      );
    }

    const leaf = flipLeafRef.current;
    if (leaf) {
      if (flipProgress.current < 1) {
        flipProgress.current = Math.min(1, flipProgress.current + delta * 2.4);
        const t = flipProgress.current;
        const eased = 1 - Math.pow(1 - t, 3);
        const angle =
          flipDir.current === 1
            ? THREE.MathUtils.lerp(0, -Math.PI, eased)
            : THREE.MathUtils.lerp(-Math.PI, 0, eased);
        leaf.rotation.y = angle;
        leaf.visible = true;
      } else {
        leaf.visible = false;
      }
    }
  });

  return (
    <group ref={spreadRef} position={[0, 0.1, 0]}>
      {/* Dark Carbon Cyan-Trimmed Backing Cover Board */}
      <mesh position={[0, 0, -0.14]} receiveShadow>
        <boxGeometry args={[pageWidth * 2 + 0.34, pageHeight + 0.22, 0.06]} />
        <meshStandardMaterial color="#111420" roughness={0.4} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0, -0.105]}>
        <boxGeometry args={[pageWidth * 2 + 0.38, pageHeight + 0.26, 0.015]} />
        <meshStandardMaterial color="#22d3ee" roughness={0.24} metalness={0.85} />
      </mesh>

      {/* Left Curved Page */}
      <mesh
        geometry={leftGeo}
        position={[-pageWidth / 2 - 0.02, 0, 0]}
        rotation={[0, 0.07 * (curvature / 100), 0]}
        onClick={(e) => {
          e.stopPropagation();
          onPrevPage();
        }}
      >
        <meshStandardMaterial
          key={leftTex ? leftTex.uuid : 'left-loading'}
          map={leftTex}
          color="#ffffff"
          roughness={0.62}
          metalness={0.05}
        />
      </mesh>

      {/* Right Curved Page */}
      <mesh
        geometry={rightGeo}
        position={[pageWidth / 2 + 0.02, 0, 0]}
        rotation={[0, -0.07 * (curvature / 100), 0]}
        onClick={(e) => {
          e.stopPropagation();
          onNextPage();
        }}
      >
        <meshStandardMaterial
          key={rightTex ? rightTex.uuid : 'right-loading'}
          map={rightTex}
          color="#ffffff"
          roughness={0.62}
          metalness={0.05}
        />
      </mesh>

      {/* Animated Turning Leaf */}
      <mesh ref={flipLeafRef} geometry={flipGeo} position={[0, 0, 0.06]} visible={false}>
        <meshStandardMaterial
          key={rightTex ? `flip-${rightTex.uuid}` : 'flip-loading'}
          map={rightTex}
          color="#fffaf0"
          side={THREE.DoubleSide}
          roughness={0.45}
          metalness={0.1}
        />
      </mesh>
    </group>
  );
}

export function SpatialReaderCanvas({
  novelTitle,
  chapterNumber,
  chapterTitle,
  leftHtml,
  rightHtml,
  leftPageNum,
  rightPageNum,
  totalPages,
  curvature,
  lighting,
  flipTrigger,
  onPrevPage,
  onNextPage,
}: SpatialReaderCanvasProps) {
  const [webglOk, setWebglOk] = useState(true);
  const [leftTex, setLeftTex] = useState<THREE.Texture | null>(null);
  const [rightTex, setRightTex] = useState<THREE.Texture | null>(null);

  const preset = LIGHTING_PRESETS[lighting];

  useEffect(() => {
    setWebglOk(detectWebGLSupport());
  }, []);

  useEffect(() => {
    let alive = true;
    void Promise.all([
      buildBookPageTexture({
        html: leftHtml,
        novelTitle,
        chapterNumber,
        chapterTitle,
        pageNumber: leftPageNum,
        totalPages,
        isFirstPage: leftPageNum === 1,
        side: 'left',
        palette: preset,
      }),
      buildBookPageTexture({
        html: rightHtml,
        novelTitle,
        chapterNumber,
        chapterTitle,
        pageNumber: rightPageNum,
        totalPages,
        isFirstPage: false,
        side: 'right',
        palette: preset,
      }),
    ]).then(([l, r]) => {
      if (!alive) return;
      setLeftTex((prev) => {
        prev?.dispose();
        return l;
      });
      setRightTex((prev) => {
        prev?.dispose();
        return r;
      });
    });

    return () => {
      alive = false;
    };
  }, [
    leftHtml,
    rightHtml,
    novelTitle,
    chapterNumber,
    chapterTitle,
    leftPageNum,
    rightPageNum,
    totalPages,
    preset,
  ]);

  if (!webglOk) {
    return null;
  }

  return (
    <div className="h-full w-full cursor-pointer">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 0.15, 5.15], fov: 42 }}
        gl={{ antialias: true }}
      >
        <color attach="background" args={[preset.bg]} />
        <fog attach="fog" args={[preset.bg, 7, 16]} />

        <ambientLight intensity={0.68} />
        <spotLight
          position={[0, 5.5, 4.2]}
          angle={0.55}
          penumbra={0.8}
          intensity={95}
          color={preset.spot}
          castShadow
        />
        <pointLight position={[-4, -1, 3]} intensity={14} color={preset.fill} />
        <pointLight position={[4, -1, 3]} intensity={14} color={preset.fill} />

        <StudioEnvironment />
        <VolumetricGoldDust count={120} radius={6.5} height={5} color={preset.dust} />

        <CurvedBookSpread
          leftTex={leftTex}
          rightTex={rightTex}
          curvature={curvature}
          flipTrigger={flipTrigger}
          onPrevPage={onPrevPage}
          onNextPage={onNextPage}
        />
      </Canvas>
    </div>
  );
}
