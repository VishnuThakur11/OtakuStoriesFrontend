'use client';

import { Environment, Lightformer } from '@react-three/drei';

/**
 * Bright daylight studio reflections for marble, champagne gold, and glossy book covers.
 */
export function StudioEnvironment() {
  return (
    <Environment resolution={256}>
      <group rotation={[-Math.PI / 3, 0, 1]}>
        <Lightformer
          form="circle"
          intensity={3.2}
          color="#fffaf2"
          position={[3, 6, 4]}
          scale={8}
        />
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#ffedd5"
          position={[-6, 3, 4]}
          scale={[8, 4, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.9}
          color="#e0f2fe"
          position={[6, 2, 3]}
          scale={[6, 4, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={1.5}
          color="#fce7f3"
          position={[0, -4, 2]}
          scale={8}
        />
      </group>
    </Environment>
  );
}
