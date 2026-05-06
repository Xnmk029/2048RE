import { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useGameStore, GRID_SIZE } from '../store/gameStore';
import { useBoardShake } from './animSystem';
import Tile from './Tile';

const BOARD_SIZE = 7.2;
const CELL_SIZE = 1.6;
const GAP = 0.1;
const TOTAL_CELL = CELL_SIZE + GAP;
const OFFSET = (BOARD_SIZE - TOTAL_CELL * GRID_SIZE + GAP) / 2;
const BOARD_DEPTH = 0.3;

export default function Board() {
  const boardState = useGameStore((s) => s.boardState);
  const direction = useGameStore((s) => s.direction);
  const moveCount = useGameStore((s) => s.moveCount);
  const groupRef = useRef<THREE.Group>(null);
  const { triggerShake } = useBoardShake(groupRef);
  const lastMoveCount = useRef(0);

  useEffect(() => {
    if (moveCount > lastMoveCount.current && direction >= 0) {
      triggerShake(direction);
    }
    lastMoveCount.current = moveCount;
  }, [moveCount, direction, triggerShake]);

  const cells = useMemo(() => {
    const result = [];
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        result.push({
          x: -BOARD_SIZE / 2 + OFFSET + x * TOTAL_CELL + CELL_SIZE / 2,
          y: BOARD_SIZE / 2 - OFFSET - y * TOTAL_CELL - CELL_SIZE / 2,
          key: `${x}-${y}`,
        });
      }
    }
    return result;
  }, []);

  return (
    <group ref={groupRef}>
      <mesh position={[0, 0, -BOARD_DEPTH / 2]}>
        <boxGeometry args={[BOARD_SIZE + 0.3, BOARD_SIZE + 0.3, BOARD_DEPTH]} />
        <meshStandardMaterial color="#0a0d12" roughness={0.7} metalness={0.3} />
      </mesh>

      <mesh position={[0, 0, 0.01]}>
        <planeGeometry args={[BOARD_SIZE, BOARD_SIZE]} />
        <meshBasicMaterial color="#111822" transparent opacity={0.6} />
      </mesh>

      {cells.map((cell) => (
        <mesh key={cell.key} position={[cell.x, cell.y, 0.02]}>
          <boxGeometry args={[CELL_SIZE, CELL_SIZE, 0.05]} />
          <meshStandardMaterial color="#1a2535" roughness={0.8} metalness={0.2} transparent opacity={0.7} />
        </mesh>
      ))}

      {boardState.map((tile, idx) => {
        if (!tile) return null;
        const x = idx % GRID_SIZE;
        const y = Math.floor(idx / GRID_SIZE);
        return (
          <Tile
            key={tile.id}
            tile={tile}
            targetX={-BOARD_SIZE / 2 + OFFSET + x * TOTAL_CELL + CELL_SIZE / 2}
            targetY={BOARD_SIZE / 2 - OFFSET - y * TOTAL_CELL - CELL_SIZE / 2}
            cellSize={CELL_SIZE}
            isNew={tile.isNew}
            isMerged={tile.isMerged}
          />
        );
      })}
    </group>
  );
}
