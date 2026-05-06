import { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { useTileAnim } from './animSystem';
import type { TileData } from '../store/gameStore';

interface TileProps {
  tile: TileData;
  targetX: number;
  targetY: number;
  cellSize: number;
  isNew?: boolean;
  isMerged?: boolean;
}

const TILE_DEPTH = 0.15;

const TILE_COLORS: Record<number, { color: string; emissive: string; emissiveIntensity: number }> = {
  2: { color: '#2a3545', emissive: '#000000', emissiveIntensity: 0 },
  4: { color: '#3a4a5c', emissive: '#000000', emissiveIntensity: 0 },
  8: { color: '#4a6a8c', emissive: '#a6ebff', emissiveIntensity: 0.05 },
  16: { color: '#5a7a9c', emissive: '#a6ebff', emissiveIntensity: 0.08 },
  32: { color: '#6a8aac', emissive: '#a6ebff', emissiveIntensity: 0.12 },
  64: { color: '#7a9abc', emissive: '#a6ebff', emissiveIntensity: 0.16 },
  128: { color: '#8aaacc', emissive: '#ffd2a0', emissiveIntensity: 0.14 },
  256: { color: '#9ab8dc', emissive: '#ffd2a0', emissiveIntensity: 0.18 },
  512: { color: '#aac8ec', emissive: '#ffd2a0', emissiveIntensity: 0.22 },
  1024: { color: '#bad8fc', emissive: '#ffd2a0', emissiveIntensity: 0.26 },
  2048: { color: '#cae8ff', emissive: '#ffd2a0', emissiveIntensity: 0.32 },
};

export default function Tile({ tile, targetX, targetY, cellSize, isNew, isMerged }: TileProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { startSlide, startPop, startMerge } = useTileAnim(groupRef);
  const [_displayValue, setDisplayValue] = useState(tile.value);
  const prevTargetRef = useRef({ x: targetX, y: targetY });
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      if (isNew) {
        if (groupRef.current) {
          groupRef.current.position.set(targetX, targetY, TILE_DEPTH / 2 + 0.03);
        }
        startPop();
      } else {
        if (groupRef.current) {
          groupRef.current.position.set(targetX, targetY, TILE_DEPTH / 2 + 0.03);
        }
      }
      prevTargetRef.current = { x: targetX, y: targetY };
      return;
    }

    const prev = prevTargetRef.current;
    if (prev.x !== targetX || prev.y !== targetY) {
      if (groupRef.current) {
        const from = new THREE.Vector3(prev.x, prev.y, TILE_DEPTH / 2 + 0.03);
        const to = new THREE.Vector3(targetX, targetY, TILE_DEPTH / 2 + 0.03);
        startSlide(from, to);
      }
      prevTargetRef.current = { x: targetX, y: targetY };
    }
  }, [targetX, targetY, isNew, startSlide, startPop]);

  useEffect(() => {
    if (isMerged) {
      setDisplayValue(tile.value);
      startMerge();
    }
  }, [isMerged, tile.value, startMerge]);

  const style = TILE_COLORS[Math.min(tile.value, 2048)] || TILE_COLORS[2];

  return (
    <group ref={groupRef} position={[targetX, targetY, TILE_DEPTH / 2 + 0.03]}>
      <mesh>
        <boxGeometry args={[cellSize - 0.08, cellSize - 0.08, TILE_DEPTH]} />
        <meshStandardMaterial
          color={style.color}
          roughness={0.4}
          metalness={0.3}
          emissive={style.emissive}
          emissiveIntensity={style.emissiveIntensity}
        />
      </mesh>
    </group>
  );
}
