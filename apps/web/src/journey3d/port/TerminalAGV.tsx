/* eslint-disable react/no-unknown-property -- React Three Fiber JSX props (position, args, …) are three.js, not DOM */
import { forwardRef, useMemo } from 'react';
import * as THREE from 'three';
import { C40, createChevronTexture, createCorrugatedTextures } from './textures';


export interface AGVMaterials {
  beacon: THREE.MeshStandardMaterial; // shared so the fleet pulses every beacon in one write
  head: THREE.MeshStandardMaterial;
}

export interface TerminalAGVProps {
  cargoColor?: string | null; // null = running empty
  mats: AGVMaterials;
}

/*
 * Cabless bi-directional automated guided vehicle (≈15 × 3 m, deck 1.6 m).
 * Local frame: travel along ±X, ground y = 0. Corner LiDAR heads, amber beacons,
 * LED headlights at both ends, 8 solid tyres, chevron bumpers, twist-lock guides.
 */
export const AGV_DECK_Y = 1.6;

export const TerminalAGV = forwardRef<THREE.Group, TerminalAGVProps>(function TerminalAGV({ cargoColor = null, mats }, ref) {
  const m = useMemo(() => {
    const { bumpMap } = createCorrugatedTextures();
    return {
      body: new THREE.MeshStandardMaterial({ color: '#f1c40f', roughness: 0.45, metalness: 0.35 }),
      deck: new THREE.MeshStandardMaterial({ color: '#2d333b', roughness: 0.7, metalness: 0.5 }),
      dark: new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.6, metalness: 0.4 }),
      tyre: new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.9 }),
      lidar: new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.1, metalness: 0.9 }),
      chevron: new THREE.MeshStandardMaterial({ map: createChevronTexture('#111827', '#facc15'), roughness: 0.5 }),
      box: new THREE.MeshStandardMaterial({ color: cargoColor ?? '#888', bumpMap, bumpScale: 2.5, roughness: 0.7, metalness: 0.35 }),
    };
  }, [cargoColor]);
  const L = 15;
  const W = 3;
  return (
    <group ref={ref}>
      <mesh position={[0, 1.0, 0]} material={m.body} castShadow receiveShadow>
        <boxGeometry args={[L - 0.6, 1.0, W]} />
      </mesh>
      <mesh position={[0, AGV_DECK_Y - 0.05, 0]} material={m.deck} receiveShadow>
        <boxGeometry args={[L - 1, 0.1, W - 0.2]} />
      </mesh>
      {/* container guides at the 40 ft corners */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[(sx * (C40.l + 0.5)) / 2, AGV_DECK_Y + 0.35, (sz * (W - 0.15)) / 2]} rotation={[0, 0, sx * 0.25]} material={m.body}>
            <boxGeometry args={[0.12, 0.8, 0.25]} />
          </mesh>
        )),
      )}
      {[-1, 1].map((s) => (
        <group key={s} position={[(s * L) / 2, 0, 0]}>
          {/* chevron bumper, headlights, LiDAR heads, beacon */}
          <mesh position={[-s * 0.1, 0.75, 0]} material={m.chevron}>
            <boxGeometry args={[0.35, 0.45, W]} />
          </mesh>
          {[-1.05, 1.05].map((z) => (
            <mesh key={z} position={[0.08 * s, 1.2, z]} material={mats.head}>
              <boxGeometry args={[0.05, 0.16, 0.42]} />
            </mesh>
          ))}
          {[-1.35, 1.35].map((z) => (
            <group key={`l${z}`} position={[-s * 0.25, 1.6, z]}>
              <mesh material={m.dark}>
                <cylinderGeometry args={[0.09, 0.09, 0.15, 10]} />
              </mesh>
              <mesh position={[0, 0.13, 0]} material={m.lidar}>
                <cylinderGeometry args={[0.11, 0.11, 0.12, 14]} />
              </mesh>
            </group>
          ))}
          <mesh position={[-s * 0.6, 1.72, 0]} material={mats.beacon}>
            <cylinderGeometry args={[0.1, 0.12, 0.2, 10]} />
          </mesh>
        </group>
      ))}
      {/* 4 axles × 2 tyres */}
      {[-5.2, -1.8, 1.8, 5.2].flatMap((x) =>
        [-1.25, 1.25].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.5, z]} rotation={[Math.PI / 2, 0, 0]} material={m.tyre} castShadow>
            <cylinderGeometry args={[0.5, 0.5, 0.45, 20]} />
          </mesh>
        )),
      )}
      {cargoColor && (
        <mesh position={[0, AGV_DECK_Y + C40.h / 2, 0]} material={m.box} castShadow>
          <boxGeometry args={[C40.l, C40.h, C40.w]} />
        </mesh>
      )}
    </group>
  );
});
