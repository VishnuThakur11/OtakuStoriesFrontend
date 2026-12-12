'use client';

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

interface VolumetricGoldDustProps {
  count?: number;
  radius?: number;
  height?: number;
  color?: string;
}

/**
 * Ambient floating gold dust motes in 3D space.
 */
export function VolumetricGoldDust({
  count = 160,
  radius = 7,
  height = 5,
  color = '#f9a8d4',
}: VolumetricGoldDustProps) {
  const pointsRef = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * radius;
      arr[i * 3] = Math.cos(angle) * r;
      arr[i * 3 + 1] = (Math.random() - 0.35) * height;
      arr[i * 3 + 2] = Math.sin(angle) * r;
    }
    return arr;
  }, [count, radius, height]);

  useFrame((state) => {
    const pts = pointsRef.current;
    if (!pts) return;
    pts.rotation.y = state.clock.elapsedTime * 0.035;
    pts.position.y = Math.sin(state.clock.elapsedTime * 0.45) * 0.12;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        color={color}
        size={0.045}
        sizeAttenuation
        transparent
        opacity={0.65}
        depthWrite={false}
      />
    </points>
  );
}
