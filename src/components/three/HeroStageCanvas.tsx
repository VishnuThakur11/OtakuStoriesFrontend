'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  memo,
  type MutableRefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { LuxuryBookMesh } from '@/components/three/LuxuryBookMesh';
import { StudioEnvironment } from '@/components/three/StudioEnvironment';
import { VolumetricGoldDust } from '@/components/three/VolumetricGoldDust';
import { detectWebGLSupport } from '@/lib/webgl';
import type { Novel } from '@/types/story';

interface HeroStageCanvasProps {
  novels: Novel[];
  activeIndex: number;
  onSelectNovel: (index: number) => void;
  onOpenNovel: (slug: string) => void;
}

const TARGET_SLOTS = {
  center: { x: 0, y: 0.22, z: 0.42, rotY: -0.06, rotZ: 0, scale: 1.0 },
  left: { x: -1.78, y: 0.1, z: -0.28, rotY: 0.26, rotZ: 0.04, scale: 0.84 },
  right: { x: 1.78, y: 0.1, z: -0.28, rotY: -0.26, rotZ: -0.04, scale: 0.84 },
  hiddenLeft: { x: -2.4, y: -0.1, z: -1.4, rotY: 0.45, rotZ: 0, scale: 0.001 },
  hiddenRight: { x: 2.4, y: -0.1, z: -1.4, rotY: -0.45, rotZ: 0, scale: 0.001 },
} as const;

/**
 * Dynamically frames camera distance for portrait mobile vs widescreen desktop canvases.
 */
function ResponsiveCameraRig() {
  const { camera, size } = useThree();

  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1);
    const cam = camera as THREE.PerspectiveCamera;
    if (aspect < 1.1) {
      cam.position.set(0, 0.25, 8.7);
      cam.fov = 42;
    } else if (aspect < 1.45) {
      cam.position.set(0, 0.28, 7.6);
      cam.fov = 41;
    } else {
      cam.position.set(0, 0.3, 6.95);
      cam.fov = 40;
    }
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  return null;
}

/**
 * Low white travertine marble plinth + warm brushed-brass trim + drifting sakura petals.
 */
function AtelierMarblePlinth({
  pointerRef,
}: {
  pointerRef: MutableRefObject<{ x: number; y: number }>;
}) {
  const rigRef = useRef<THREE.Group>(null);
  const petalsRef = useRef<THREE.Group>(null);

  const sakuraPetals = useMemo(
    () => [
      { pos: [-2.1, 0.9, 0.7] as [number, number, number], rot: [0.4, 0.2, 0.8] as [number, number, number], s: 0.14 },
      { pos: [2.25, 1.2, 0.4] as [number, number, number], rot: [-0.3, 0.5, -0.4] as [number, number, number], s: 0.12 },
      { pos: [-1.4, -0.82, 1.1] as [number, number, number], rot: [1.4, 0.1, 0.3] as [number, number, number], s: 0.11 },
      { pos: [1.5, -0.82, 1.05] as [number, number, number], rot: [1.45, -0.2, -0.5] as [number, number, number], s: 0.12 },
      { pos: [0.4, 1.55, -0.5] as [number, number, number], rot: [0.2, 0.8, 0.6] as [number, number, number], s: 0.1 },
      { pos: [-2.4, -0.15, 0.3] as [number, number, number], rot: [0.6, -0.4, 0.9] as [number, number, number], s: 0.13 },
    ],
    []
  );

  const petalGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.65, 0.95, 6, 4);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, Math.sin(x * 3.0) * 0.09 + Math.cos(y * 2.2) * 0.04);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }, []);

  useEffect(() => {
    return () => {
      petalGeo.dispose();
    };
  }, [petalGeo]);

  useFrame((state, delta) => {
    const rig = rigRef.current;
    if (rig) {
      const targetRotY = pointerRef.current.x * 0.08;
      const targetRotX = -pointerRef.current.y * 0.03;
      rig.rotation.y = THREE.MathUtils.lerp(rig.rotation.y, targetRotY, Math.min(1, delta * 4));
      rig.rotation.x = THREE.MathUtils.lerp(rig.rotation.x, targetRotX, Math.min(1, delta * 4));
    }

    const petals = petalsRef.current;
    if (petals) {
      petals.rotation.y = Math.sin(state.clock.elapsedTime * 0.25) * 0.1;
      petals.position.y = Math.sin(state.clock.elapsedTime * 0.7) * 0.04;
    }
  });

  return (
    <group ref={rigRef}>
      {/* Contact Shadow Plane offset cleanly below plinth bottom to avoid WebGL Z-fighting */}
      <mesh position={[0, -1.66, -0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.4, 2.5]} />
        <meshBasicMaterial
          color="#b5a48e"
          transparent
          opacity={0.18}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={1}
        />
      </mesh>

      {/* Sculpted Architectural White Travertine Marble Plinth (clear non-overlapping layers) */}
      <group position={[0, -1.42, -0.05]}>
        <mesh position={[0, 0.14, 0]}>
          <boxGeometry args={[4.5, 0.18, 1.95]} />
          <meshStandardMaterial color="#f6f1e9" roughness={0.3} metalness={0.05} />
        </mesh>
        <mesh position={[0, 0.025, 0]}>
          <boxGeometry args={[4.38, 0.032, 1.85]} />
          <meshStandardMaterial color="#caa45f" roughness={0.28} metalness={0.78} />
        </mesh>
        <mesh position={[0, -0.09, 0]}>
          <boxGeometry args={[4.44, 0.17, 1.9]} />
          <meshStandardMaterial color="#e6ded0" roughness={0.45} metalness={0.05} />
        </mesh>
      </group>

      {/* Delicate Drifting Sakura Petals */}
      <group ref={petalsRef}>
        {sakuraPetals.map((p, idx) => (
          <mesh key={idx} geometry={petalGeo} position={p.pos} rotation={p.rot} scale={p.s}>
            <meshStandardMaterial
              color={idx % 2 === 0 ? '#fbcfe8' : '#fce7f3'}
              roughness={0.5}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function getSlotTarget(rel: number, count: number) {
  if (rel === 0) return TARGET_SLOTS.center;
  if (rel === -1) return TARGET_SLOTS.left;
  if (rel === 1) return TARGET_SLOTS.right;
  if (count === 2 && rel !== 0) return TARGET_SLOTS.right;
  return rel < 0 ? TARGET_SLOTS.hiddenLeft : TARGET_SLOTS.hiddenRight;
}

function TrioBookSlot({
  novel,
  rel,
  count,
  onSelect,
  onOpen,
}: {
  novel: Novel;
  rel: number;
  count: number;
  onSelect: () => void;
  onOpen: () => void;
}) {
  const slotRef = useRef<THREE.Group>(null);
  const posRef = useRef(new THREE.Vector3());
  const targetVecRef = useRef(new THREE.Vector3());
  const rotYRef = useRef(0);
  const rotZRef = useRef(0);
  const scaleRef = useRef(1);

  useLayoutEffect(() => {
    const slot = slotRef.current;
    if (!slot) return;
    const t = getSlotTarget(rel, count);
    posRef.current.set(t.x, t.y, t.z);
    rotYRef.current = t.rotY;
    rotZRef.current = t.rotZ;
    scaleRef.current = t.scale;
    slot.position.copy(posRef.current);
    slot.rotation.set(-0.04, rotYRef.current, rotZRef.current);
    slot.scale.setScalar(scaleRef.current);
    slot.visible = scaleRef.current > 0.02;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_state, delta) => {
    const slot = slotRef.current;
    if (!slot) return;
    const t = getSlotTarget(rel, count);
    const k = Math.min(1, delta * 8);
    targetVecRef.current.set(t.x, t.y, t.z);
    posRef.current.lerp(targetVecRef.current, k);
    rotYRef.current = THREE.MathUtils.lerp(rotYRef.current, t.rotY, k);
    rotZRef.current = THREE.MathUtils.lerp(rotZRef.current, t.rotZ, k);
    scaleRef.current = THREE.MathUtils.lerp(scaleRef.current, t.scale, k);

    slot.position.copy(posRef.current);
    slot.rotation.set(-0.04, rotYRef.current, rotZRef.current);
    slot.scale.setScalar(scaleRef.current);
    slot.visible = scaleRef.current > 0.02;
  });

  const isCenter = rel === 0;
  const isVisibleArc = Math.abs(rel) <= 1;

  return (
    <group ref={slotRef}>
      <LuxuryBookMesh
        title={novel.title}
        subtitle={novel.subtitle}
        synopsis={novel.synopsis}
        authorName={novel.authorName}
        coverImageUrl={novel.coverImageUrl}
        scale={1}
        highlighted={isCenter}
        floatIntensity={isCenter ? 0.3 : 0}
        onClick={() => {
          if (!isVisibleArc) return;
          if (isCenter) {
            onOpen();
          } else {
            onSelect();
          }
        }}
      />
    </group>
  );
}

function EditorialThreeBookTrio({
  novels,
  activeIndex,
  dragOffsetRef,
  onSelectNovel,
  onOpenNovel,
}: {
  novels: Novel[];
  activeIndex: number;
  dragOffsetRef: MutableRefObject<number>;
  onSelectNovel: (index: number) => void;
  onOpenNovel: (slug: string) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const count = novels.length;

  useFrame((_state, delta) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      dragOffsetRef.current * 0.5,
      Math.min(1, delta * 8)
    );
  });

  // Keep every book mounted cleanly so cycling activeIndex never destroys/re-fetches cover textures
  return (
    <group ref={groupRef}>
      {novels.map((novel, idx) => {
        const half = Math.floor(count / 2);
        const rel = count === 1 ? 0 : ((idx - activeIndex + count + half) % count) - half;

        return (
          <TrioBookSlot
            key={novel._id}
            novel={novel}
            rel={rel}
            count={count}
            onSelect={() => onSelectNovel(idx)}
            onOpen={() => onOpenNovel(novel.slug)}
          />
        );
      })}
    </group>
  );
}

export const HeroStageCanvas = memo(function HeroStageCanvas({
  novels,
  activeIndex,
  onSelectNovel,
  onOpenNovel,
}: HeroStageCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglOk, setWebglOk] = useState(true);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  const pointerRef = useRef({ x: 0, y: 0 });
  const dragOffsetRef = useRef(0);
  const dragState = useRef<{ active: boolean; startX: number }>({
    active: false,
    startX: 0,
  });

  useEffect(() => {
    setWebglOk(detectWebGLSupport());
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { threshold: 0.05 }
    );
    io.observe(el);

    const onVisibility = () => {
      setTabVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerRef.current.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;

    if (dragState.current.active) {
      const dx = e.clientX - dragState.current.startX;
      dragOffsetRef.current = dx * 0.004;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragState.current = { active: true, startX: e.clientX };
  };

  const handlePointerUp = () => {
    if (!dragState.current.active) return;
    const offset = dragOffsetRef.current;
    if (Math.abs(offset) > 0.14 && novels.length > 1) {
      const stepDir = offset < 0 ? 1 : -1;
      onSelectNovel((activeIndex + stepDir + novels.length) % novels.length);
    }
    dragState.current.active = false;
    dragOffsetRef.current = 0;
  };

  if (!webglOk) {
    return (
      <div className="flex h-full items-center justify-center gap-3 px-4">
        {novels.slice(0, 3).map((n, i) => (
          <img
            key={n._id}
            src={n.coverImageUrl || '/covers/crimson-moon-academy.jpg'}
            alt={n.title}
            className={`rounded-r-lg object-cover shadow-xl ${
              i === 1 ? 'h-56 w-40 z-10' : 'h-44 w-32 opacity-95'
            }`}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      style={{ touchAction: 'pan-y' }}
      className="h-full w-full min-w-0 cursor-grab active:cursor-grabbing select-none"
    >
      <Canvas
        frameloop={inView && tabVisible ? 'always' : 'demand'}
        dpr={[1, 2]}
        camera={{ position: [0, 0.3, 6.95], fov: 40, near: 0.5, far: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <ResponsiveCameraRig />
        <ambientLight intensity={1.1} />
        <directionalLight position={[4, 7, 5]} intensity={1.4} color="#fff8ee" />
        <pointLight position={[-4, 2, 3]} intensity={5} color="#fde68a" />
        <pointLight position={[4, 1.5, 4]} intensity={4} color="#fbcfe8" />

        <StudioEnvironment />
        <VolumetricGoldDust count={65} radius={6} height={4} color="#f9a8d4" />

        <AtelierMarblePlinth pointerRef={pointerRef} />
        {novels.length > 0 && (
          <EditorialThreeBookTrio
            novels={novels}
            activeIndex={activeIndex}
            dragOffsetRef={dragOffsetRef}
            onSelectNovel={onSelectNovel}
            onOpenNovel={onOpenNovel}
          />
        )}
      </Canvas>
    </div>
  );
});
