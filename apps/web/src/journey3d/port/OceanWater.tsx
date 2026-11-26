/* eslint-disable react/no-unknown-property -- React Three Fiber JSX props (position, args, …) are three.js, not DOM */
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';

export interface OceanWaterProps {
  waveHeight: number; // metres, peak amplitude of the largest swell
  waveSpeed?: number;
  isNight?: boolean;
  size?: [number, number];
  segments?: number;
  position?: [number, number, number];
}

/**
 * Sum of four Gerstner-style sine swells displaced in the vertex shader, with analytic
 * normals and foam on the steepest crests. Injected into MeshStandardMaterial via
 * onBeforeCompile so it keeps PBR lighting, fog and the environment reflections.
 */
export function OceanWater({ waveHeight, waveSpeed = 1, isNight = false, size = [1400, 1400], segments = 280, position = [0, 0, -520] }: OceanWaterProps) {
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uAmp: { value: waveHeight }, uSpeed: { value: waveSpeed } }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#0d3b52', roughness: 0.18, metalness: 0.1 });
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime; uniform float uAmp; uniform float uSpeed;
          varying float vCrest;
          // dir.xy, wavelength, relative amplitude
          const vec4 W[4] = vec4[4](vec4(1.0,0.35,60.0,1.0), vec4(-0.4,1.0,31.0,0.45), vec4(0.8,-0.6,17.0,0.25), vec4(0.2,0.9,9.0,0.12));
          vec3 ocean(vec2 p, out vec3 n) {
            float h = 0.0; vec2 d = vec2(0.0);
            for (int i = 0; i < 4; i++) {
              vec2 dir = normalize(W[i].xy);
              float k = 6.28318 / W[i].z;
              float c = sqrt(9.81 / k) * uSpeed;
              float a = uAmp * W[i].w;
              float f = k * (dot(dir, p) - c * uTime);
              h += a * sin(f);
              d += dir * a * k * cos(f);
            }
            n = normalize(vec3(-d.x, 1.0, -d.y));
            return vec3(p.x, h, p.y);
          }`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          `vec3 oceanN; vec3 oceanP = ocean(position.xz, oceanN);
          vec3 objectNormal = oceanN;
          #ifdef USE_TANGENT
            vec3 objectTangent = vec3(1.0, 0.0, 0.0);
          #endif`,
        )
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed = oceanP;
          // Foam only where the summed swell is near its peak (max ≈ 1.8 × uAmp) and steep.
          vCrest = clamp(oceanP.y / max(uAmp * 1.6, 0.001), 0.0, 1.0) * clamp((1.0 - oceanN.y) * 40.0, 0.0, 1.0);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vCrest;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.92, 0.95), smoothstep(0.75, 1.0, vCrest) * 0.45);`,
        );
    };
    return m;
  }, [uniforms]);

  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(size[0], size[1], segments, segments);
    g.rotateX(-Math.PI / 2); // vertices now in the XZ plane, so position.xz is the sea surface
    return g;
  }, [size[0], size[1], segments]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    uniforms.uTime.value = clock.getElapsedTime();
    uniforms.uAmp.value = THREE.MathUtils.lerp(uniforms.uAmp.value, waveHeight, 0.05);
    uniforms.uSpeed.value = waveSpeed;
    material.color.set(isNight ? '#0b2740' : '#0d3b52');
  });

  return <mesh geometry={geometry} material={material} position={position} receiveShadow />;
}
