/* eslint-disable react/no-unknown-property -- React Three Fiber JSX props (position, args, …) are three.js, not DOM */
import { useMemo } from 'react';
import * as THREE from 'three';

export interface FloodlightTowersProps {
  isNight: boolean;
  deckY?: number;
  towers?: [number, number][];
  lit?: number[]; // indices that carry a real point light
}

/*
 * 36 m high-mast LED floodlight towers on the apron (tapered octagonal mast, ring headframe
 * with 8 luminaires, maintenance platform). Only some towers carry a real light source —
 * point lights are expensive — the rest are emissive so they still read as lit.
 */
const MAST = 36;
const TOWERS: [number, number][] = [
  [-90, 52],
  [-30, 52],
  [30, 52],
  [90, 52],
  [-60, 110],
  [0, 110],
  [60, 110],
  [120, 80],
];
const LIT = new Set([1, 2, 5]);

export function FloodlightTowers({ isNight, deckY = 5.25, towers = TOWERS, lit = [...LIT] }: FloodlightTowersProps) {
  const m = useMemo(
    () => ({
      mast: new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.4, metalness: 0.8 }),
      frame: new THREE.MeshStandardMaterial({ color: '#4b5563', roughness: 0.5, metalness: 0.7 }),
      lamp: new THREE.MeshStandardMaterial({ color: '#f8fafc', emissive: '#fff7e0', emissiveIntensity: 0 }),
    }),
    [],
  );
  m.lamp.emissiveIntensity = isNight ? 6 : 0.1;

  return (
    <group>
      {towers.map(([x, z], i) => (
        <group key={`${x}${z}`} position={[x, deckY, z]}>
          <mesh position={[0, 0.4, 0]} material={m.frame}>
            <cylinderGeometry args={[1.0, 1.1, 0.8, 8]} />
          </mesh>
          <mesh position={[0, MAST / 2, 0]} material={m.mast} castShadow>
            <cylinderGeometry args={[0.28, 0.75, MAST, 8]} />
          </mesh>
          <mesh position={[0, 12, 0]} material={m.frame}>
            <cylinderGeometry args={[1.1, 1.1, 0.08, 16]} />
          </mesh>
          <mesh position={[0, MAST, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.frame}>
            <torusGeometry args={[1.6, 0.1, 8, 24]} />
          </mesh>
          {Array.from({ length: 8 }, (_, k) => {
            const a = (k / 8) * Math.PI * 2;
            return (
              <group key={k} position={[Math.cos(a) * 1.6, MAST - 0.3, Math.sin(a) * 1.6]} rotation={[0, -a, 0]}>
                <mesh rotation={[0, 0, -0.5]} material={m.frame}>
                  <boxGeometry args={[0.15, 0.7, 0.9]} />
                </mesh>
                <mesh position={[0.08, -0.04, 0]} rotation={[0, 0, -0.5]} material={m.lamp}>
                  <boxGeometry args={[0.02, 0.6, 0.8]} />
                </mesh>
              </group>
            );
          })}
          {isNight && lit.includes(i) && <pointLight position={[0, MAST - 1.5, 0]} color="#fff2d6" intensity={2600} distance={95} decay={1.6} />}
        </group>
      ))}
    </group>
  );
}
