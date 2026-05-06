import { useRef, useEffect, useMemo, useCallback } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';

const MAX_PARTICLES = 600;
const PARTICLE_SIZE = 0.06;

interface Particle {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number; maxLife: number;
  size: number;
  r: number; g: number; b: number;
  alpha: number;
  type: 'combo' | 'energy' | 'rating';
}

type TriggerType = 'combo' | 'energy' | 'rating';

interface BurstConfig {
  count: number;
  speed: number;
  spread: number;
  lifeMin: number; lifeMax: number;
  sizeMin: number; sizeMax: number;
  colorFn: () => [number, number, number];
}

const BURST_CONFIGS: Record<TriggerType, BurstConfig> = {
  combo: {
    count: 35,
    speed: 2.8,
    spread: 5.0,
    lifeMin: 1.2, lifeMax: 2.4,
    sizeMin: 0.8, sizeMax: 1.6,
    colorFn: () => {
      const t = Math.random();
      if (t < 0.4) return [0.65, 0.92, 1.0];
      if (t < 0.7) return [0.9, 0.82, 0.6];
      return [0.75, 0.95, 0.85];
    },
  },
  energy: {
    count: 80,
    speed: 5.5,
    spread: 6.5,
    lifeMin: 0.6, lifeMax: 1.2,
    sizeMin: 1.2, sizeMax: 2.4,
    colorFn: () => {
      const t = Math.random();
      if (t < 0.5) return [1.0, 0.85, 0.45];
      return [1.0, 0.55, 0.35];
    },
  },
  rating: {
    count: 50,
    speed: 3.8,
    spread: 5.5,
    lifeMin: 1.6, lifeMax: 3.0,
    sizeMin: 1.0, sizeMax: 2.0,
    colorFn: () => {
      const t = Math.random();
      if (t < 0.33) return [1.0, 0.95, 0.65];
      if (t < 0.66) return [0.65, 0.92, 1.0];
      return [1.0, 0.72, 0.78];
    },
  },
};

function spawnBurst(particles: Particle[], type: TriggerType, intensityMult: number = 1): void {
  const cfg = BURST_CONFIGS[type];
  const count = Math.floor(cfg.count * intensityMult);
  for (let i = 0; i < count && particles.length < MAX_PARTICLES; i++) {
    const angle = Math.random() * Math.PI * 2;
    const angleV = (Math.random() - 0.5) * Math.PI * 0.6;
    const spd = cfg.speed * (0.5 + Math.random() * 0.5);
    const [r, g, b] = cfg.colorFn();
    particles.push({
      x: (Math.random() - 0.5) * cfg.spread * 0.3,
      y: (Math.random() - 0.5) * cfg.spread * 0.15,
      z: -2 + Math.random() * 0.5,
      vx: Math.cos(angle) * Math.cos(angleV) * spd,
      vy: Math.sin(angleV) * spd * 0.7 + 0.8,
      vz: Math.sin(angle) * Math.cos(angleV) * spd * 0.25,
      life: 0,
      maxLife: cfg.lifeMin + Math.random() * (cfg.lifeMax - cfg.lifeMin),
      size: cfg.sizeMin + Math.random() * (cfg.sizeMax - cfg.sizeMin),
      r, g, b,
      alpha: 1.0,
      type,
    });
  }
}

export default function ParticleSystem() {
  const pointsRef = useRef<THREE.Points>(null);
  const particlesRef = useRef<Particle[]>([]);
  const prevComboRef = useRef(0);
  const prevEnergyRef = useRef(0);
  const prevRatingRef = useRef('C');
  const energyWasFullRef = useRef(false);

  const positions = useMemo(() => new Float32Array(MAX_PARTICLES * 3), []);
  const colors = useMemo(() => new Float32Array(MAX_PARTICLES * 3), []);
  const sizes = useMemo(() => new Float32Array(MAX_PARTICLES), []);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geo.setDrawRange(0, 0);
    return geo;
  }, [positions, colors, sizes]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      },
      vertexShader: `
        attribute float size;
        attribute vec3 color;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uPixelRatio;
        void main() {
          vColor = color;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * uPixelRatio * (280.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
          vAlpha = smoothstep(0.0, 0.08, gl_PointSize / uPixelRatio);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 center = gl_PointCoord - 0.5;
          float dist = length(center);
          float core = exp(-dist * dist * 18.0);
          float glow = exp(-dist * dist * 5.0) * 0.5;
          float alpha = (core + glow) * vAlpha;
          if (alpha < 0.008) discard;
          vec3 col = vColor * (core * 1.4 + glow * 0.8);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }, []);

  const checkTriggers = useCallback(() => {
    const state = useGameStore.getState();
    const particles = particlesRef.current;

    const comboMeter = state.comboMeter;
    if (comboMeter > prevComboRef.current && state.moveCount > 0) {
      const delta = comboMeter - prevComboRef.current;
      const mult = Math.min(2.0, 0.5 + delta / 40);
      spawnBurst(particles, 'combo', mult);
    }
    prevComboRef.current = comboMeter;

    const energy = state.energy;
    const energyMax = state.energyMax;
    const isFull = energy >= energyMax * 0.98;
    if (isFull && !energyWasFullRef.current) {
      spawnBurst(particles, 'energy', 1.0);
    }
    energyWasFullRef.current = isFull;
    if (energy !== prevEnergyRef.current && energy > prevEnergyRef.current) {
      prevEnergyRef.current = energy;
    }

    const rating = state.comboRating;
    if (rating !== prevRatingRef.current) {
      const ratingMap: Record<string, number> = { C: 0, B: 0.6, A: 1.0, S: 1.5, SS: 2.0, SSS: 2.8 };
      const mult = ratingMap[rating] || 0;
      if (mult > 0) {
        spawnBurst(particles, 'rating', mult);
      }
      prevRatingRef.current = rating;
    }
  }, []);

  useFrame((_, delta) => {
    checkTriggers();

    const pts = particlesRef.current;
    const dt = Math.min(delta, 0.05);

    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i];
      p.life += dt;
      const ratio = p.life / p.maxLife;
      if (ratio >= 1) {
        pts.splice(i, 1);
        continue;
      }

      p.vy -= 0.6 * dt;
      p.vx *= 0.985;
      p.vy *= 0.988;
      p.vz *= 0.99;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      let fade: number;
      if (p.type === 'energy') {
        fade = 1 - ratio * ratio;
      } else if (p.type === 'combo') {
        fade = 1 - Math.pow(ratio, 0.7);
      } else {
        fade = 1 - Math.pow(ratio, 0.5);
      }
      p.alpha = fade * Math.max(0, 1 - ratio * 0.6);

      const idx = i * 3;
      positions[idx] = p.x;
      positions[idx + 1] = p.y;
      positions[idx + 2] = p.z;
      colors[idx] = p.r * p.alpha;
      colors[idx + 1] = p.g * p.alpha;
      colors[idx + 2] = p.b * p.alpha;
      sizes[i] = p.size * p.alpha * PARTICLE_SIZE * 100;
    }

    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.color.needsUpdate = true;
    geometry.attributes.size.needsUpdate = true;
    geometry.setDrawRange(0, pts.length);
  });

  useEffect(() => {
    const handleResize = () => {
      if (material.uniforms.uPixelRatio) {
        material.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 2);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [material]);

  return (
    <points ref={pointsRef} geometry={geometry} material={material} />
  );
}
