/* eslint-disable react/no-unknown-property -- React Three Fiber JSX props (position, args, …) are three.js, not DOM */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { rng } from './textures';

/**
 * Tileable water normal map generated on a canvas (sum of wrapped sine swells + fine chop),
 * so three's Water shader needs no downloaded `waternormals.jpg`.
 */
function waterNormals(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  if (!ctx) return tex;
  const r = rng(5);
  // Integer wave numbers keep every component periodic over the tile → seamless.
  const waves = Array.from({ length: 14 }, (_, i) => ({
    kx: Math.round((r() * 2 - 1) * (2 + i * 1.4)),
    ky: Math.round((r() * 2 - 1) * (2 + i * 1.4)) || 1,
    a: 1 / (1 + i * 0.6),
    p: r() * Math.PI * 2,
  }));
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let v = 0;
      for (const w of waves) v += w.a * Math.sin(((w.kx * x + w.ky * y) / size) * Math.PI * 2 + w.p);
      h[y * size + x] = v;
    }
  const img = ctx.createImageData(size, size);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)] ?? 0;
  const n = new THREE.Vector3();
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      n.set(-(at(x + 1, y) - at(x - 1, y)) * 0.9, -(at(x, y + 1) - at(x, y - 1)) * 0.9, 1).normalize();
      const i = (y * size + x) * 4;
      img.data[i] = (n.x * 0.5 + 0.5) * 255;
      img.data[i + 1] = (n.y * 0.5 + 0.5) * 255;
      img.data[i + 2] = (n.z * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export interface RealisticOceanProps {
  size: [number, number];
  position: [number, number, number];
  /** Reflection render-target size; the reflection pass re-renders the scene, so keep it modest. */
  resolution?: number;
  active?: boolean; // false freezes the ripples (reduced motion)
  /** Skip the reflection pass (hide the sea) once the camera is farther than this from the sea centre. */
  maxCameraDistance?: number;
}

/**
 * Planar-reflection ocean (three's Water shader): mirrors the sky, cranes and ship, with sun
 * glint and animated distortion. Sun direction/colour follow the scene's shadow-casting light.
 */
export function RealisticOcean({ size, position, resolution = 512, active = true, maxCameraDistance = Infinity }: RealisticOceanProps) {
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const centre = useMemo(() => new THREE.Vector3(...position), [position[0], position[1], position[2]]); // eslint-disable-line react-hooks/exhaustive-deps
  const [w, h] = size;
  const water = useMemo(() => {
    const m = new Water(new THREE.PlaneGeometry(w, h), {
      textureWidth: resolution,
      textureHeight: resolution,
      waterNormals: waterNormals(),
      sunDirection: new THREE.Vector3(0.3, 0.6, -1).normalize(),
      sunColor: 0xfff1d6,
      waterColor: 0x0b3a52,
      distortionScale: 2.6,
      fog: true,
    });
    m.rotation.x = -Math.PI / 2;
    const u = m.material.uniforms;
    if (u.size) u.size.value = 2.2; // ripple scale: smaller value = bigger swells
    return m;
  }, [w, h, resolution]);

  useEffect(
    () => () => {
      water.geometry.dispose();
      water.material.dispose();
    },
    [water],
  );

  const light = useMemo(() => ({ ref: null as THREE.DirectionalLight | null }), []);
  useFrame((_, dt) => {
    water.visible = camera.position.distanceTo(centre) < maxCameraDistance;
    if (!water.visible) return;
    const u = water.material.uniforms;
    if (active && u.time) u.time.value += Math.min(dt, 0.1) * 0.6;
    if (!light.ref)
      scene.traverse((o) => {
        const d = o as THREE.DirectionalLight;
        if (d.isDirectionalLight && d.castShadow) light.ref = d;
      });
    const l = light.ref;
    if (l && u.sunDirection && u.sunColor) {
      (u.sunDirection.value as THREE.Vector3).copy(l.position).sub(l.target.position).normalize();
      (u.sunColor.value as THREE.Color).copy(l.color);
    }
  });

  return <primitive object={water} position={position} />;
}
