/* eslint-disable react/no-unknown-property -- React Three Fiber JSX props (position, args, …) are three.js, not DOM */
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { C40, createChevronTexture, createCorrugatedTextures } from './textures';


export interface PortGantryCraneProps {
  position: [number, number, number]; // rail level, centred between the rails
  phaseOffset?: number; // seconds
  active: boolean;
  speed?: number;
  containerColor?: string;
  gauge?: number; // rail gauge (m)
  shipZ?: number; // trolley position over the pick row (local, sea side negative)
  landZ?: number; // trolley position over the drop lane
  pickY?: number; // spreader height on top of the ship stack
}

/*
 * Post-Panamax ship-to-shore crane. Local frame: rails along X, gauge along Z (sea side −Z).
 * Legs at z = ±11 (22 m gauge), boom 41 m above rail reaching 54 m over the water,
 * 26 m backreach with the machinery house, A-frame + forestays, trolley, ropes, spreader.
 */
const LEG_X = 8.5;
const BOOM_Y = 41;
const OUTREACH = -54;
const BACKREACH = 26;
const HOIST_TOP = 33; // spreader height while travelling
const DROP_Y = 4.4; // spreader height when the box sits on an AGV deck
const CYCLE = 30; // seconds per move at speed 1

const seg = (t: number, a: number, b: number) => THREE.MathUtils.smoothstep(t, a, b);
const mix = THREE.MathUtils.lerp;

function Lattice({ from, to, size, mat }: { from: THREE.Vector3; to: THREE.Vector3; size: number; mat: THREE.Material }) {
  const d = new THREE.Vector3().subVectors(to, from);
  const len = d.length();
  const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return (
    <mesh position={mid} quaternion={q} material={mat} castShadow>
      <boxGeometry args={[size, len, size]} />
    </mesh>
  );
}

export function PortGantryCrane({
  position,
  phaseOffset = 0,
  active,
  speed = 1,
  containerColor = '#2b709c',
  gauge = 22,
  shipZ: SHIP_Z = -40,
  landZ: LAND_Z = 0,
  pickY: PICK_Y = 15.6,
}: PortGantryCraneProps) {
  const LEG_Z = gauge / 2;
  const trolley = useRef<THREE.Group>(null);
  const spreader = useRef<THREE.Group>(null);
  const box = useRef<THREE.Mesh>(null);
  const ropes = useRef<THREE.Group>(null);
  const clock = useRef(phaseOffset);

  const mats = useMemo(() => {
    const { bumpMap } = createCorrugatedTextures();
    return {
      paint: new THREE.MeshStandardMaterial({ color: '#e2a72e', roughness: 0.5, metalness: 0.4 }),
      paintDark: new THREE.MeshStandardMaterial({ color: '#b98516', roughness: 0.55, metalness: 0.4 }),
      white: new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.5 }),
      dark: new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.6, metalness: 0.5 }),
      glass: new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.08, metalness: 0.9 }),
      rope: new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.4, metalness: 0.8 }),
      chevron: new THREE.MeshStandardMaterial({ map: createChevronTexture('#111827', '#facc15'), roughness: 0.5 }),
      box: new THREE.MeshStandardMaterial({ color: containerColor, bumpMap, bumpScale: 2.5, roughness: 0.7, metalness: 0.35 }),
    };
  }, [containerColor]);

  useFrame((_, dt) => {
    if (active) clock.current += Math.min(dt, 0.1) * speed;
    const f = (clock.current % CYCLE) / CYCLE;
    let tz = LAND_Z;
    if (f < 0.15) tz = mix(LAND_Z, SHIP_Z, seg(f, 0, 0.15));
    else if (f < 0.4) tz = SHIP_Z;
    else if (f < 0.58) tz = mix(SHIP_Z, LAND_Z, seg(f, 0.4, 0.58));
    let sy = HOIST_TOP;
    if (f >= 0.15 && f < 0.28) sy = mix(HOIST_TOP, PICK_Y, seg(f, 0.15, 0.28));
    else if (f >= 0.28 && f < 0.4) sy = mix(PICK_Y, HOIST_TOP, seg(f, 0.3, 0.4));
    else if (f >= 0.58 && f < 0.7) sy = mix(HOIST_TOP, DROP_Y, seg(f, 0.58, 0.7));
    else if (f >= 0.7 && f < 0.82) sy = mix(DROP_Y, HOIST_TOP, seg(f, 0.72, 0.82));
    trolley.current?.position.set(0, BOOM_Y - 1.2, tz);
    spreader.current?.position.set(0, sy - (BOOM_Y - 1.2), 0);
    if (ropes.current) {
      const len = BOOM_Y - 1.2 - sy;
      ropes.current.scale.set(1, len, 1);
      ropes.current.position.set(0, -len / 2, 0);
    }
    if (box.current) box.current.visible = f > 0.28 && f < 0.71;
  });

  const legs: [number, number][] = [
    [-LEG_X, -LEG_Z],
    [LEG_X, -LEG_Z],
    [-LEG_X, LEG_Z],
    [LEG_X, LEG_Z],
  ];
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  return (
    <group position={position}>
      {/* travel bogies on the rails */}
      {legs.map(([x, z]) => (
        <group key={`b${x}${z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.9, 0]} material={mats.dark} castShadow>
            <boxGeometry args={[6, 1.2, 1.4]} />
          </mesh>
          {[-2.2, -0.75, 0.75, 2.2].map((wx) => (
            <mesh key={wx} position={[wx, 0.45, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.dark}>
              <cylinderGeometry args={[0.45, 0.45, 0.5, 16]} />
            </mesh>
          ))}
          <mesh position={[0, 1.6, 0]} material={mats.chevron}>
            <boxGeometry args={[6.05, 0.3, 1.45]} />
          </mesh>
        </group>
      ))}
      {/* portal legs, sill beams, portal beams, diagonals */}
      {legs.map(([x, z]) => (
        <mesh key={`l${x}${z}`} position={[x, BOOM_Y / 2 + 1, z]} material={mats.paint} castShadow>
          <boxGeometry args={[1.6, BOOM_Y - 2, 1.6]} />
        </mesh>
      ))}
      {[-LEG_Z, LEG_Z].map((z) => (
        <group key={`s${z}`}>
          <mesh position={[0, 2.4, z]} material={mats.paint} castShadow>
            <boxGeometry args={[2 * LEG_X + 1.6, 1.4, 1.4]} />
          </mesh>
          <mesh position={[0, 27, z]} material={mats.paint} castShadow>
            <boxGeometry args={[2 * LEG_X + 1.6, 1.8, 1.6]} />
          </mesh>
          <Lattice from={V(-LEG_X, 3, z)} to={V(LEG_X, 26, z)} size={0.6} mat={mats.paintDark} />
        </group>
      ))}
      {[-LEG_X, LEG_X].map((x) => (
        <group key={`p${x}`}>
          <mesh position={[x, 27, 0]} material={mats.paint} castShadow>
            <boxGeometry args={[1.4, 1.6, 2 * LEG_Z]} />
          </mesh>
          <Lattice from={V(x, 28, -LEG_Z)} to={V(x, BOOM_Y - 1, 0)} size={0.5} mat={mats.paintDark} />
          <Lattice from={V(x, 28, LEG_Z)} to={V(x, BOOM_Y - 1, 0)} size={0.5} mat={mats.paintDark} />
        </group>
      ))}
      {/* boom girders (twin box girders), cross-ties, trolley rails */}
      {[-2.2, 2.2].map((x) => (
        <group key={`g${x}`}>
          <mesh position={[x, BOOM_Y, (OUTREACH + BACKREACH) / 2]} material={mats.paint} castShadow>
            <boxGeometry args={[1.1, 2.4, BACKREACH - OUTREACH]} />
          </mesh>
          <mesh position={[x * 0.82, BOOM_Y - 1.3, (OUTREACH + BACKREACH) / 2]} material={mats.dark}>
            <boxGeometry args={[0.25, 0.2, BACKREACH - OUTREACH]} />
          </mesh>
        </group>
      ))}
      {Array.from({ length: 16 }, (_, i) => OUTREACH + 2 + i * 5.2).map((z) => (
        <mesh key={`t${z}`} position={[0, BOOM_Y + 1.1, z]} material={mats.paintDark}>
          <boxGeometry args={[4.4, 0.25, 0.4]} />
        </mesh>
      ))}
      {/* A-frame apex + forestays to the boom tip, backstays to the backreach */}
      {[-2.2, 2.2].map((x) => (
        <group key={`a${x}`}>
          <Lattice from={V(x, BOOM_Y + 1, -LEG_Z)} to={V(x, 72, 2)} size={0.9} mat={mats.paint} />
          <Lattice from={V(x, BOOM_Y + 1, LEG_Z)} to={V(x, 72, 2)} size={0.9} mat={mats.paint} />
          <Lattice from={V(x, 72, 2)} to={V(x, BOOM_Y + 1.2, OUTREACH + 1)} size={0.3} mat={mats.dark} />
          <Lattice from={V(x, 72, 2)} to={V(x, BOOM_Y + 1.2, -26)} size={0.3} mat={mats.dark} />
          <Lattice from={V(x, 72, 2)} to={V(x, BOOM_Y + 1.2, BACKREACH - 2)} size={0.3} mat={mats.dark} />
        </group>
      ))}
      <mesh position={[0, 72.3, 2]} material={mats.paint}>
        <boxGeometry args={[5.4, 1.2, 1.6]} />
      </mesh>
      <mesh position={[0, 73.2, 2]}>
        <sphereGeometry args={[0.3, 10, 10]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={2} />
      </mesh>
      {/* boom tip chevrons, machinery house, operator cab under the trolley */}
      <mesh position={[0, BOOM_Y, OUTREACH - 0.3]} material={mats.chevron}>
        <boxGeometry args={[5.6, 2.5, 0.5]} />
      </mesh>
      <mesh position={[0, BOOM_Y + 3.2, BACKREACH - 6]} material={mats.white} castShadow>
        <boxGeometry args={[8, 4, 9]} />
      </mesh>
      {[-1, 0, 1].map((i) => (
        <mesh key={i} position={[4.01, BOOM_Y + 3.4, BACKREACH - 6 + i * 2.6]} material={mats.dark}>
          <boxGeometry args={[0.04, 1.2, 1.6]} />
        </mesh>
      ))}
      {/* trolley with hanging cab, ropes and spreader */}
      <group ref={trolley} position={[0, BOOM_Y - 1.2, LAND_Z]}>
        <mesh position={[0, 1.6, 0]} material={mats.paintDark} castShadow>
          <boxGeometry args={[4.2, 1.2, 5]} />
        </mesh>
        <group position={[2.6, -1.4, -1]}>
          <mesh material={mats.white} castShadow>
            <boxGeometry args={[1.8, 2.2, 2.4]} />
          </mesh>
          <mesh position={[0, -0.2, -1.21]} material={mats.glass}>
            <boxGeometry args={[1.6, 1.4, 0.04]} />
          </mesh>
          <mesh position={[0, -1.11, 0]} material={mats.glass}>
            <boxGeometry args={[1.6, 0.04, 2.1]} />
          </mesh>
        </group>
        <group ref={ropes}>
          {[
            [-1.6, -2],
            [1.6, -2],
            [-1.6, 2],
            [1.6, 2],
          ].map(([x, z]) => (
            <mesh key={`${x}${z}`} position={[x ?? 0, 0, z ?? 0]} material={mats.rope}>
              <cylinderGeometry args={[0.035, 0.035, 1, 6]} />
            </mesh>
          ))}
        </group>
        <group ref={spreader}>
          {/* telescopic spreader: main beam, end beams with flippers, headblock */}
          <mesh position={[0, 0.6, 0]} material={mats.dark}>
            <boxGeometry args={[1.8, 0.5, 2.2]} />
          </mesh>
          <mesh position={[0, 0.2, 0]} material={mats.paint}>
            <boxGeometry args={[C40.l, 0.35, 0.6]} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[(s * C40.l) / 2, 0.2, 0]} material={mats.paint}>
              <boxGeometry args={[0.5, 0.45, C40.w]} />
            </mesh>
          ))}
          <mesh ref={box} position={[0, -C40.h / 2, 0]} material={mats.box} castShadow visible={false}>
            <boxGeometry args={[C40.l, C40.h, C40.w]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
