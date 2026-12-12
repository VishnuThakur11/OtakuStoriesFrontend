'use client';

import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { LuxuryBookMesh } from '@/components/three/LuxuryBookMesh';
import { StudioEnvironment } from '@/components/three/StudioEnvironment';
import { VolumetricGoldDust } from '@/components/three/VolumetricGoldDust';
import { detectWebGLSupport } from '@/lib/webgl';
import type { Novel } from '@/types/story';

function OrbitalGoldRings() {
  const ringsRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!ringsRef.current) return;
    ringsRef.current.rotation.z = state.clock.elapsedTime * 0.12;
    ringsRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.25) * 0.12;
  });

  return (
    <group ref={ringsRef}>
      <mesh rotation={[Math.PI / 2.25, 0.2, 0]}>
        <torusGeometry args={[1.65, 0.008, 12, 96]} />
        <meshStandardMaterial
          color="#caa45f"
          emissive="#b45309"
          emissiveIntensity={0.45}
          metalness={0.85}
          roughness={0.22}
        />
      </mesh>
      <mesh rotation={[Math.PI / 1.9, -0.32, 0.2]}>
        <torusGeometry args={[1.95, 0.006, 12, 96]} />
        <meshStandardMaterial
          color="#f9a8d4"
          emissive="#f472b6"
          emissiveIntensity={0.35}
          metalness={0.75}
          roughness={0.28}
        />
      </mesh>
    </group>
  );
}

export function InspectableVolumeCanvas({ novel }: { novel: Novel }) {
  const [webglOk, setWebglOk] = useState(true);

  useEffect(() => {
    setWebglOk(detectWebGLSupport());
  }, []);

  if (!webglOk) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="w-56 aspect-[2/3] overflow-hidden rounded-r-xl rounded-l-[3px] border border-indigo-300/40 book-cover-shadow">
          {novel.coverImageUrl ? (
            <img
              src={novel.coverImageUrl}
              alt={novel.title}
              className="h-full w-full object-cover"
            />
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full cursor-grab active:cursor-grabbing">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0.4, 0.2, 4.35], fov: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      >
        <ambientLight intensity={1.05} />
        <directionalLight position={[3, 5.5, 4.5]} intensity={1.45} color="#fff8ee" />
        <pointLight position={[-3.5, -1, 3.5]} intensity={6} color="#fde68a" />
        <pointLight position={[0, 1.5, -4]} intensity={5} color="#fbcfe8" />

        <StudioEnvironment />
        <VolumetricGoldDust count={85} radius={5.5} height={4.5} color="#caa45f" />

        <group rotation={[0.06, -0.25, 0.04]}>
          <LuxuryBookMesh
            title={novel.title}
            subtitle={novel.subtitle}
            synopsis={novel.synopsis}
            authorName={novel.authorName}
            coverImageUrl={novel.coverImageUrl}
            scale={1.08}
            floatIntensity={0.45}
          />
          <OrbitalGoldRings />
        </group>

        <OrbitControls
          enableZoom={false}
          enablePan={false}
          enableDamping
          dampingFactor={0.07}
          rotateSpeed={0.85}
          autoRotate
          autoRotateSpeed={0.65}
        />
      </Canvas>
    </div>
  );
}
