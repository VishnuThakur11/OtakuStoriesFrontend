'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { loadSafeCoverTexture, wrapCanvasText } from '@/lib/webgl';

interface LuxuryBookMeshProps {
  title: string;
  subtitle?: string;
  synopsis: string;
  authorName: string;
  coverImageUrl?: string;
  scale?: number;
  highlighted?: boolean;
  floatIntensity?: number;
  onClick?: () => void;
  onPointerOver?: () => void;
  onPointerOut?: () => void;
}

/**
 * Physical 3D collector's hardcover volume with anime cover art, embossed gold-foil
 * spine, readable back-cover synopsis, textured page block, and silk ribbon bookmark.
 */
export function LuxuryBookMesh({
  title,
  subtitle,
  synopsis,
  authorName,
  coverImageUrl,
  scale = 1,
  highlighted = false,
  floatIntensity = 0,
  onClick,
  onPointerOver,
  onPointerOut,
}: LuxuryBookMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const frontMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const backMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const spineMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const paperMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const [coverTex, setCoverTex] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let alive = true;
    void loadSafeCoverTexture(coverImageUrl, title, authorName).then((tex) => {
      if (!alive) {
        tex.dispose();
        return;
      }
      setCoverTex((prev) => {
        prev?.dispose();
        return tex;
      });
    });
    return () => {
      alive = false;
    };
  }, [coverImageUrl, title, authorName]);

  useEffect(() => {
    if (frontMatRef.current) {
      frontMatRef.current.needsUpdate = true;
    }
  }, [coverTex]);

  // Procedural embossed gold-foil spine texture
  const spineTexture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 768;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#132033';
    ctx.fillRect(0, 0, 128, 768);

    ctx.fillStyle = '#f6d08a';
    [48, 62, 706, 720].forEach((y) => ctx.fillRect(10, y, 108, 4));

    ctx.save();
    ctx.translate(64, 384);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#fdf8f0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 28px Georgia, serif';
    const shortTitle = title.length > 34 ? `${title.slice(0, 32)}…` : title;
    ctx.fillText(shortTitle, 0, 0);
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [title]);

  // Procedural back-cover synopsis texture
  const backCoverTexture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 768;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 512, 768);
    grad.addColorStop(0, '#19223d');
    grad.addColorStop(1, '#0e1322');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 768);

    ctx.strokeStyle = '#a5b4fc';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, 464, 720);
    ctx.lineWidth = 1;
    ctx.strokeRect(36, 36, 440, 696);

    ctx.fillStyle = '#fbcfe8';
    ctx.textAlign = 'center';
    ctx.font = '600 18px Georgia, serif';
    ctx.fillText('COLLECTOR EDITION SYNOPSIS', 256, 98);

    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.font = '400 22px Georgia, serif';
    const lines = wrapCanvasText(ctx, synopsis, 390, 14);
    lines.forEach((line, idx) => {
      ctx.fillText(line, 62, 160 + idx * 34);
    });

    ctx.fillStyle = '#a5b4fc';
    ctx.textAlign = 'center';
    ctx.font = '600 17px Georgia, serif';
    ctx.fillText(subtitle || `WRITTEN BY ${authorName.toUpperCase()}`, 256, 668);

    ctx.fillStyle = 'rgba(224, 231, 255, 0.7)';
    ctx.font = '500 14px Georgia, serif';
    ctx.fillText('OTAKU STORY · ATELIER ARCHIVE', 256, 702);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [synopsis, subtitle, authorName]);

  // Paper edges texture
  const paperTexture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#efe7d4';
    ctx.fillRect(0, 0, 64, 256);
    for (let x = 0; x < 64; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? 'rgba(130, 110, 80, 0.16)' : 'rgba(255,255,255,0.22)';
      ctx.fillRect(x, 0, 1, 256);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useFrame((state) => {
    const group = groupRef.current;
    if (!group) return;
    if (floatIntensity > 0) {
      group.position.y = Math.sin(state.clock.elapsedTime * 1.4) * 0.05 * floatIntensity;
    }
  });

  const width = 1.48;
  const height = 2.18;
  const depth = 0.28;
  const boardThickness = 0.03;
  const spineThickness = 0.03;
  const boardWidth = width - spineThickness - 0.002;
  const boardCenterX = spineThickness / 2 + 0.001;

  return (
    <group
      ref={groupRef}
      scale={scale}
      onClick={(e) => {
        if (onClick) {
          e.stopPropagation();
          onClick();
        }
      }}
      onPointerOver={(e) => {
        if (onPointerOver) {
          e.stopPropagation();
          onPointerOver();
        }
      }}
      onPointerOut={(e) => {
        if (onPointerOut) {
          e.stopPropagation();
          onPointerOut();
        }
      }}
    >
      {/* Front Hardcover Board (solid matte cloth edges — zero texture UV smearing on thin sides) */}
      <mesh position={[boardCenterX, 0, depth / 2 - boardThickness / 2]}>
        <boxGeometry args={[boardWidth, height, boardThickness]} />
        <meshStandardMaterial
          color="#161f33"
          roughness={0.55}
          metalness={0.12}
        />
      </mesh>

      {/* Front Cover Artwork Plane (cleanly offset in front of board, never UV-stretched on edges) */}
      <mesh position={[boardCenterX, 0, depth / 2 + 0.003]}>
        <planeGeometry args={[boardWidth - 0.012, height - 0.012]} />
        <meshStandardMaterial
          ref={frontMatRef}
          map={coverTex}
          color={coverTex ? '#ffffff' : '#261f1b'}
          roughness={0.48}
          metalness={0.08}
          emissive={highlighted ? '#3a2b1c' : '#000000'}
          emissiveIntensity={highlighted ? 0.12 : 0}
        />
      </mesh>

      {/* Back Hardcover Board (solid matte cloth edges) */}
      <mesh position={[boardCenterX, 0, -depth / 2 + boardThickness / 2]}>
        <boxGeometry args={[boardWidth, height, boardThickness]} />
        <meshStandardMaterial
          color="#161f33"
          roughness={0.55}
          metalness={0.12}
        />
      </mesh>

      {/* Back Cover Synopsis Plane */}
      <mesh position={[boardCenterX, 0, -depth / 2 - 0.003]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[boardWidth - 0.012, height - 0.012]} />
        <meshStandardMaterial
          ref={backMatRef}
          map={backCoverTexture}
          color="#ffffff"
          roughness={0.5}
          metalness={0.1}
        />
      </mesh>

      {/* Gold-Foil Embossed Spine (starts left of front/back boards — zero coplanar overlap) */}
      <mesh position={[-width / 2 + spineThickness / 2, 0, 0]}>
        <boxGeometry args={[spineThickness, height, depth]} />
        <meshStandardMaterial
          color="#132033"
          roughness={0.45}
          metalness={0.28}
        />
      </mesh>

      {/* Spine Title Artwork Plane */}
      <mesh position={[-width / 2 - 0.003, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[depth - 0.016, height - 0.016]} />
        <meshStandardMaterial
          ref={spineMatRef}
          map={spineTexture}
          color="#ffffff"
          roughness={0.38}
          metalness={0.35}
        />
      </mesh>

      {/* Cream Paper Page Block cleanly recessed inside boards & spine */}
      <mesh position={[0.025, 0, 0]}>
        <boxGeometry args={[width - 0.1, height - 0.08, depth - 0.08]} />
        <meshStandardMaterial
          ref={paperMatRef}
          map={paperTexture}
          color="#f4ecd9"
          roughness={0.86}
          metalness={0.04}
        />
      </mesh>

      {/* Brushed Champagne Corner Brackets (inset inside edge, calm specular roughness) */}
      {[
        [width / 2 - 0.065, height / 2 - 0.065],
        [width / 2 - 0.065, -height / 2 + 0.065],
      ].map(([x, y], i) => (
        <mesh key={i} position={[x, y, depth / 2 + 0.008]}>
          <boxGeometry args={[0.09, 0.09, 0.008]} />
          <meshStandardMaterial color="#e8c37a" metalness={0.58} roughness={0.38} />
        </mesh>
      ))}

      {/* Coral-Rose Silk Bookmark Ribbon */}
      <mesh position={[0.26, -height / 2 - 0.1, 0.01]} rotation={[0, 0, -0.05]}>
        <boxGeometry args={[0.07, 0.22, 0.01]} />
        <meshStandardMaterial color="#f46b78" metalness={0.45} roughness={0.35} />
      </mesh>
    </group>
  );
}
