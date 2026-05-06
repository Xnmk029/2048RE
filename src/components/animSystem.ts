import { useRef, useEffect, useCallback } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export type AnimPhase = 'idle' | 'slide' | 'pop' | 'merge' | 'board-shake';

interface AnimState {
  phase: AnimPhase;
  startTime: number;
  duration: number;
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromScale: number;
  toScale: number;
  fromOpacity: number;
  toOpacity: number;
  shakeDir: THREE.Vector3;
  shakeAmp: number;
  onComplete?: () => void;
}

const EASING = {
  materialOut(t: number): number {
    return t * t * (3 - 2 * t * t);
  },
  easeOut(t: number): number {
    return 1 - Math.pow(1 - t, 3);
  },
  easeOutBack(t: number): number {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  boardShake(t: number, dir: THREE.Vector3, amp: number): THREE.Vector3 {
    if (t < 0.36) {
      const p = t / 0.36;
      return dir.clone().multiplyScalar(amp * p);
    }
    if (t < 0.68) {
      const p = (t - 0.36) / 0.32;
      return dir.clone().multiplyScalar(amp * (1 - p) * -0.28);
    }
    return new THREE.Vector3(0, 0, 0);
  },
};

export { EASING };

export function useTileAnim(groupRef: React.RefObject<THREE.Group | null>) {
  const animRef = useRef<AnimState | null>(null);
  const scaleRef = useRef(new THREE.Vector3(1, 1, 1));

  const startSlide = useCallback((from: THREE.Vector3, to: THREE.Vector3, onComplete?: () => void) => {
    animRef.current = {
      phase: 'slide',
      startTime: performance.now(),
      duration: 150,
      fromPos: from.clone(),
      toPos: to.clone(),
      fromScale: 1,
      toScale: 1,
      fromOpacity: 1,
      toOpacity: 1,
      shakeDir: new THREE.Vector3(),
      shakeAmp: 0,
      onComplete,
    };
  }, []);

  const startPop = useCallback((onComplete?: () => void) => {
    animRef.current = {
      phase: 'pop',
      startTime: performance.now(),
      duration: 180,
      fromPos: new THREE.Vector3(),
      toPos: new THREE.Vector3(),
      fromScale: 0.5,
      toScale: 1,
      fromOpacity: 0,
      toOpacity: 1,
      shakeDir: new THREE.Vector3(),
      shakeAmp: 0,
      onComplete,
    };
  }, []);

  const startMerge = useCallback((onComplete?: () => void) => {
    animRef.current = {
      phase: 'merge',
      startTime: performance.now(),
      duration: 200,
      fromPos: new THREE.Vector3(),
      toPos: new THREE.Vector3(),
      fromScale: 1,
      toScale: 1,
      fromOpacity: 1,
      toOpacity: 1,
      shakeDir: new THREE.Vector3(),
      shakeAmp: 0,
      onComplete,
    };
  }, []);

  useFrame(() => {
    const anim = animRef.current;
    if (!anim || !groupRef.current) return;

    const elapsed = performance.now() - anim.startTime;
    const t = Math.min(elapsed / anim.duration, 1);
    const group = groupRef.current;

    switch (anim.phase) {
      case 'slide': {
        const e = EASING.materialOut(t);
        group.position.lerpVectors(anim.fromPos, anim.toPos, e);
        break;
      }
      case 'pop': {
        const e = EASING.easeOut(t);
        const s = anim.fromScale + (anim.toScale - anim.fromScale) * e;
        scaleRef.current.set(s, s, s);
        group.scale.copy(scaleRef.current);
        break;
      }
      case 'merge': {
        let s: number;
        if (t < 0.5) {
          const p = t / 0.5;
          s = 1 + 0.16 * EASING.easeOut(p);
        } else {
          const p = (t - 0.5) / 0.5;
          s = 1.16 - 0.16 * EASING.easeOut(p);
        }
        scaleRef.current.set(s, s, s);
        group.scale.copy(scaleRef.current);
        break;
      }
      default:
        break;
    }

    if (t >= 1) {
      if (anim.onComplete) anim.onComplete();
      animRef.current = null;
    }
  });

  return { startSlide, startPop, startMerge, animRef };
}

export function useBoardShake(groupRef: React.RefObject<THREE.Group | null>) {
  const shakeRef = useRef<{
    startTime: number;
    duration: number;
    dir: THREE.Vector3;
    amp: number;
  } | null>(null);

  const triggerShake = useCallback((direction: number) => {
    const dirs = [
      new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, -1, 0),
    ];
    shakeRef.current = {
      startTime: performance.now(),
      duration: 240,
      dir: dirs[direction],
      amp: 0.08,
    };
  }, []);

  useFrame(() => {
    const shake = shakeRef.current;
    if (!shake || !groupRef.current) return;

    const elapsed = performance.now() - shake.startTime;
    const t = Math.min(elapsed / shake.duration, 1);
    const offset = EASING.boardShake(t, shake.dir, shake.amp);
    groupRef.current.position.copy(offset);

    if (t >= 1) {
      groupRef.current.position.set(0, 0, 0);
      shakeRef.current = null;
    }
  });

  return { triggerShake };
}
