/* eslint-disable react/no-unknown-property -- React Three Fiber JSX props (position, args, …) are three.js, not DOM */
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { TerminalAGV, type AGVMaterials } from './TerminalAGV';

export interface AGVFleetProps {
  active: boolean;
  speedMultiplier: number;
  isNight: boolean;
  deckY?: number;
  laneZ?: number; // first straight (the second is laneZ + 2·radius)
  straight?: number;
  radius?: number;
  centerX?: number;
  count?: number; // vehicles on the loop (max 6)
}

/*
 * Six AGVs circulating on a racetrack lane under the STS cranes: straights along X at
 * z = 30 (eastbound) and z = 38 (westbound), 4 m-radius U-turns at x = ±100.
 * Position is a pure function of arc length, so vehicles never overlap.
 */
const COLORS: (string | null)[] = ['#2b709c', null, '#c94a24', '#1e5c3a', null, '#b7791f'];

function onTrack(s: number, STRAIGHT: number, R: number, Z0: number, CX: number) {
  const PERIM = 2 * STRAIGHT + 2 * Math.PI * R;
  const p = ((s % PERIM) + PERIM) % PERIM;
  const half = STRAIGHT / 2;
  const r = onTrackLocal(p, half, STRAIGHT, R, Z0);
  return { ...r, x: r.x + CX };
}
function onTrackLocal(p: number, half: number, STRAIGHT: number, R: number, Z0: number) {
  if (p < STRAIGHT) return { x: -half + p, z: Z0, yaw: 0 };
  if (p < STRAIGHT + Math.PI * R) {
    const a = (p - STRAIGHT) / R; // 0 → π
    return { x: half + Math.sin(a) * R, z: Z0 + R - Math.cos(a) * R, yaw: a };
  }
  if (p < 2 * STRAIGHT + Math.PI * R) return { x: half - (p - STRAIGHT - Math.PI * R), z: Z0 + 2 * R, yaw: Math.PI };
  const a = (p - 2 * STRAIGHT - Math.PI * R) / R;
  return { x: -half - Math.sin(a) * R, z: Z0 + 2 * R - (R - Math.cos(a) * R), yaw: Math.PI + a };
}

export function AGVFleet({ active, speedMultiplier, isNight, deckY = 5.25, laneZ: Z0 = 30, straight: STRAIGHT = 200, radius: R = 4, centerX = 0, count = 6 }: AGVFleetProps) {
  const colors = COLORS.slice(0, count);
  const PERIM = 2 * STRAIGHT + 2 * Math.PI * R;
  const refs = useRef<(THREE.Group | null)[]>([]);
  const dist = useRef(0);
  const mats = useMemo<AGVMaterials>(
    () => ({
      beacon: new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#f59e0b', emissiveIntensity: 1 }),
      head: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e0f2fe', emissiveIntensity: 0.5 }),
    }),
    [],
  );

  useFrame(({ clock }, dt) => {
    if (active) dist.current += Math.min(dt, 0.1) * 6.5 * speedMultiplier; // 6.5 m/s ≈ 23 km/h
    const t = clock.getElapsedTime();
    mats.beacon.emissiveIntensity = 0.6 + (Math.sin(t * 6) > 0 ? (isNight ? 5 : 2.5) : 0);
    mats.head.emissiveIntensity = isNight ? 4 : 0.5;
    refs.current.forEach((g, i) => {
      if (!g) return;
      const p = onTrack(dist.current + (i * PERIM) / colors.length, STRAIGHT, R, Z0, centerX);
      g.position.set(p.x, deckY, p.z);
      g.rotation.y = -p.yaw;
    });
  });

  return (
    <group>
      {/* painted lane markings */}
      {[Z0 - 2, Z0 + 2, Z0 + 2 * R - 2, Z0 + 2 * R + 2].map((z) => (
        <mesh key={z} position={[centerX, deckY + 0.02, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[STRAIGHT + 8, 0.2]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.7} />
        </mesh>
      ))}
      {colors.map((c, i) => (
        <TerminalAGV key={i} ref={(el) => (refs.current[i] = el)} cargoColor={c} mats={mats} />
      ))}
    </group>
  );
}
