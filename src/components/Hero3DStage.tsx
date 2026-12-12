'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useLiteMode } from '@/components/providers/LiteModeProvider';
import { StudioEnvironment } from '@/components/three/StudioEnvironment';
import { detectWebGLSupport } from '@/lib/webgl';
import type { Novel } from '@/types/story';

interface Hero3DStageProps {
  novel: Novel;
  fallbackImage: string;
}

/**
 * Multi-part 3D Neon Void-Blade Katana + orbiting 3D faceted crystal shards + energy rings
 * framing the centerpiece anime character artwork without any hard box borders.
 */
function VoidBladeDiorama({
  imageUrl,
  pointerRef,
}: {
  imageUrl: string;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
}) {
  const rigRef = useRef<THREE.Group>(null);
  const swordRef = useRef<THREE.Group>(null);
  const shardsRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const [charTex, setCharTex] = useState<{ tex: THREE.Texture; aspect: number } | null>(null);

  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!alive) return;
      const w = img.naturalWidth || 864;
      const h = img.naturalHeight || 1152;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, w, h);

      // Soft radial + dark-background feathering so the character blends seamlessly into the hero
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const cx = w * 0.5;
      const cy = h * 0.46;
      const rx = w * 0.49;
      const ry = h * 0.49;

      for (let y = 0; y < h; y += 1) {
        for (let x = 0; x < w; x += 1) {
          const i = (y * w + x) * 4;
          const maxCh = Math.max(data[i], data[i + 1], data[i + 2]);
          const lumaAlpha = maxCh <= 14 ? 0 : maxCh >= 40 ? 1 : (maxCh - 14) / 26;
          const dx = (x - cx) / rx;
          const dy = (y - cy) / ry;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const edgeAlpha = dist <= 0.65 ? 1 : dist >= 1.0 ? 0 : 1 - (dist - 0.65) / 0.35;
          data[i + 3] = Math.round(255 * Math.min(lumaAlpha, edgeAlpha));
        }
      }
      ctx.putImageData(imgData, 0, 0);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      setCharTex((prev) => {
        prev?.tex.dispose();
        return { tex, aspect: w / h };
      });
    };
    img.src = imageUrl;

    return () => {
      alive = false;
    };
  }, [imageUrl]);

  const shards = useMemo(
    () => [
      { pos: [-1.45, 0.72, 0.5] as [number, number, number], scale: [0.16, 0.28, 0.14] as [number, number, number], rot: [0.3, 0.4, 0.6] as [number, number, number], color: '#22d3ee' },
      { pos: [1.55, 0.58, 0.35] as [number, number, number], scale: [0.18, 0.3, 0.15] as [number, number, number], rot: [0.7, 0.2, -0.4] as [number, number, number], color: '#c084fc' },
      { pos: [-1.2, -0.55, 0.6] as [number, number, number], scale: [0.14, 0.24, 0.12] as [number, number, number], rot: [-0.4, 0.8, 0.2] as [number, number, number], color: '#818cf8' },
      { pos: [1.35, -0.62, 0.55] as [number, number, number], scale: [0.15, 0.26, 0.14] as [number, number, number], rot: [0.5, -0.3, 0.9] as [number, number, number], color: '#22d3ee' },
      { pos: [0.85, 1.12, -0.25] as [number, number, number], scale: [0.11, 0.2, 0.11] as [number, number, number], rot: [0.2, 0.5, -0.3] as [number, number, number], color: '#e879f9' },
      { pos: [-0.95, 1.05, -0.2] as [number, number, number], scale: [0.12, 0.22, 0.12] as [number, number, number], rot: [-0.6, 0.3, 0.4] as [number, number, number], color: '#38bdf8' },
    ],
    []
  );

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (rigRef.current) {
      const targetY = pointerRef.current.x * 0.24;
      const targetX = -pointerRef.current.y * 0.1;
      rigRef.current.rotation.y = THREE.MathUtils.lerp(
        rigRef.current.rotation.y,
        targetY,
        Math.min(1, delta * 5)
      );
      rigRef.current.rotation.x = THREE.MathUtils.lerp(
        rigRef.current.rotation.x,
        targetX,
        Math.min(1, delta * 5)
      );
    }

    if (swordRef.current) {
      swordRef.current.position.y = Math.sin(t * 1.4) * 0.06;
      swordRef.current.rotation.z = -0.68 + Math.sin(t * 0.9) * 0.04;
    }

    if (shardsRef.current) {
      shardsRef.current.rotation.y = t * 0.22;
      shardsRef.current.position.y = Math.sin(t * 1.1) * 0.06;
    }

    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.3;
    }
  });

  const charH = 2.65;
  const charW = charTex ? charH * charTex.aspect : charH * 0.75;

  return (
    <group ref={rigRef} position={[0.1, -0.05, 0]}>
      {/* Glowing Portal Energy Ring behind diorama */}
      <mesh ref={ringRef} position={[0, 0.05, -0.65]}>
        <torusGeometry args={[1.38, 0.018, 16, 80]} />
        <meshStandardMaterial
          color="#22d3ee"
          emissive="#8b5cf6"
          emissiveIntensity={1.6}
          metalness={0.85}
          roughness={0.2}
        />
      </mesh>
      <mesh position={[0, 0.05, -0.7]} rotation={[0.18, -0.22, 0]}>
        <torusGeometry args={[1.65, 0.01, 12, 80]} />
        <meshStandardMaterial
          color="#c084fc"
          emissive="#06b6d4"
          emissiveIntensity={1.2}
          metalness={0.85}
          roughness={0.25}
        />
      </mesh>

      {/* Centerpiece Character Layer */}
      {charTex && (
        <mesh position={[0, 0.05, -0.05]}>
          <planeGeometry args={[charW, charH]} />
          <meshBasicMaterial
            key={charTex.tex.uuid}
            map={charTex.tex}
            transparent
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Sculpted 3D Neon Katana Model in Foreground Depth */}
      <group ref={swordRef} position={[0.25, -0.1, 0.38]} rotation={[0.14, -0.25, -0.68]}>
        {/* Blade */}
        <mesh position={[0, 0.85, 0]}>
          <boxGeometry args={[0.055, 1.9, 0.018]} />
          <meshStandardMaterial
            color="#e0f2fe"
            emissive="#22d3ee"
            emissiveIntensity={1.4}
            metalness={0.92}
            roughness={0.12}
          />
        </mesh>
        {/* Violet Spine Edge */}
        <mesh position={[-0.025, 0.85, 0]}>
          <boxGeometry args={[0.018, 1.88, 0.022]} />
          <meshStandardMaterial
            color="#c084fc"
            emissive="#a855f7"
            emissiveIntensity={1.8}
            metalness={0.8}
            roughness={0.2}
          />
        </mesh>
        {/* Tsuba Handguard */}
        <mesh position={[0, -0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.14, 0.14, 0.035, 24]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
        </mesh>
        {/* Hilt (Tsuka) */}
        <mesh position={[0, -0.45, 0]}>
          <cylinderGeometry args={[0.036, 0.042, 0.62, 16]} />
          <meshStandardMaterial color="#1e1b4b" roughness={0.6} metalness={0.3} />
        </mesh>
        {/* Pommel Cap */}
        <mesh position={[0, -0.77, 0]}>
          <cylinderGeometry args={[0.045, 0.036, 0.06, 16]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#06b6d4"
            emissiveIntensity={0.8}
            metalness={0.9}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Orbiting 3D Faceted Obsidian & Neon Shards */}
      <group ref={shardsRef}>
        {shards.map((shard, idx) => (
          <mesh
            key={idx}
            position={shard.pos}
            scale={shard.scale}
            rotation={shard.rot}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial
              color="#141829"
              metalness={0.88}
              roughness={0.2}
              emissive={shard.color}
              emissiveIntensity={0.55}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/**
 * Isolated 3D hero diorama rendered cleanly inside the right side of the Hero Banner.
 * Automatically pauses GPU rendering when scrolled off-screen or in Lite Mode.
 */
export function Hero3DStage({ novel, fallbackImage }: Hero3DStageProps) {
  const { liteMode } = useLiteMode();
  const containerRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [webglReady, setWebglReady] = useState(false);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    setWebglReady(detectWebGLSupport());
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        setIsVisible(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.05 }
    );
    observer.observe(el);

    const onVis = () => setIsVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const show3D = !liteMode && webglReady;
  const stageArt =
    novel.slug === 'lanterns-above-kurogane-station'
      ? '/covers/hero-diorama.jpg'
      : fallbackImage;

  return (
    <div
      ref={containerRef}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        pointerRef.current.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        pointerRef.current.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      }}
      className="relative h-72 sm:h-96 lg:h-[400px] w-full overflow-hidden"
    >
      {/* Static high-priority fallback for Lite Mode or non-WebGL browsers */}
      {!show3D ? (
        <div className="relative h-full w-full">
          <img
            src={stageArt}
            alt={novel.title}
            loading="eager"
            fetchPriority="high"
            className="h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#121521] via-[#121521]/40 to-transparent"
          />
        </div>
      ) : (
        <Suspense
          fallback={
            <img
              src={stageArt}
              alt={novel.title}
              loading="eager"
              fetchPriority="high"
              className="h-full w-full object-cover object-center"
            />
          }
        >
          <Canvas
            dpr={[1, 1.5]}
            frameloop={isVisible ? 'always' : 'never'}
            camera={{ position: [0, 0.1, 4.1], fov: 38 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          >
            <ambientLight intensity={0.75} />
            <directionalLight position={[2.5, 4, 3]} intensity={1.8} color="#e0f2fe" />
            <pointLight position={[-3, 1.5, 2.5]} intensity={10} color="#a855f7" />
            <pointLight position={[3, -0.5, 2.5]} intensity={10} color="#06b6d4" />

            <StudioEnvironment />

            <VoidBladeDiorama imageUrl={stageArt} pointerRef={pointerRef} />
          </Canvas>
        </Suspense>
      )}
    </div>
  );
}
