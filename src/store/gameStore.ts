import { create } from 'zustand';

export const GRID_SIZE = 4;

export interface TileData {
  id: number;
  idx: number;
  value: number;
  isNew?: boolean;
  isMerged?: boolean;
}

export interface EnemyData {
  row: string;
  hp: number;
  maxHp: number;
  attack: number;
  dead: boolean;
}

export interface ComboState {
  value: number;
  streak: number;
  mergeCount: number;
  sequenceLength: number;
  kind: string;
  rating: string;
  mergedValues: number[];
}

export type GamePhase = 'PLAY' | 'ANIM' | 'OVER';

interface GameStore {
  boardState: (TileData | null)[];
  enemies: EnemyData[];
  gamePhase: GamePhase;
  tileId: number;
  playerHp: number;
  playerMaxHp: number;
  energy: number;
  energyMax: number;
  comboMeter: number;
  comboRating: string;
  turnProgress: number;
  turnTotal: number;
  comboState: { streak: number; last: ComboState | null };
  direction: number;
  moveCount: number;

  move: (direction: number) => void;
  resetGame: () => void;
  setDirection: (dir: number) => void;
}

const enemyRows = [
  { prefix: 'A', hpRange: [18, 32] },
  { prefix: 'B', hpRange: [34, 58] },
  { prefix: 'C', hpRange: [60, 96] },
];

const enemyHpSamples = [1, 0.7, 0.5, 0.3, 0.1];

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function comboLevel(score: number): string {
  if (score >= 155) return 'SSS';
  if (score >= 115) return 'SS';
  if (score >= 80) return 'S';
  if (score >= 50) return 'A';
  if (score >= 25) return 'B';
  return 'C';
}

function comboMultiplier(rating: string): number {
  const map: Record<string, number> = { C: 1, B: 1.12, A: 1.28, S: 1.55, SS: 1.9, SSS: 2.35 };
  return map[rating] || 1;
}

function generateEnemies(): EnemyData[] {
  const enemies: EnemyData[] = [];
  enemyRows.forEach((rowInfo) => {
    const count = randomInt(1, 3);
    for (let i = 0; i < count; i++) {
      const maxHp = randomInt(rowInfo.hpRange[0], rowInfo.hpRange[1]);
      const hpRatio = enemyHpSamples[Math.floor(Math.random() * enemyHpSamples.length)];
      enemies.push({
        row: rowInfo.prefix,
        hp: Math.round(maxHp * hpRatio),
        maxHp,
        attack: randomInt(Math.floor(rowInfo.hpRange[0] / 6), Math.floor(rowInfo.hpRange[1] / 5)),
        dead: false,
      });
    }
  });
  return enemies;
}

function getFrontActiveEnemies(enemies: EnemyData[]): EnemyData[] {
  const rows = ['C', 'B', 'A'];
  for (const row of rows) {
    const active = enemies.filter((e) => e.row === row && !e.dead && e.hp > 0);
    if (active.length) return active;
  }
  return [];
}

function compactEnemies(enemies: EnemyData[]): EnemyData[] {
  let alive = enemies.filter((e) => !e.dead && e.hp > 0);
  const rowsByName: Record<string, EnemyData[]> = { A: [], B: [], C: [] };
  alive.forEach((e) => {
    if (rowsByName[e.row]) rowsByName[e.row].push(e);
  });
  if (rowsByName.C.length === 0) {
    rowsByName.C = rowsByName.B.map((e) => ({ ...e, row: 'C' }));
    rowsByName.B = rowsByName.A.map((e) => ({ ...e, row: 'B' }));
    rowsByName.A = [];
  }
  alive = [...rowsByName.A, ...rowsByName.B, ...rowsByName.C];
  if (alive.length === 0) return generateEnemies();
  return alive;
}

function detectSequenceCombo(values: number[]): number {
  const powers: Record<number, boolean> = {};
  values.forEach((v) => (powers[v] = true));
  let best = 0;
  Object.keys(powers)
    .map(Number)
    .sort((a, b) => a - b)
    .forEach((value) => {
      let length = 0;
      let current = value;
      while (powers[current]) {
        length++;
        current *= 2;
      }
      if (length > best) best = length;
    });
  return best >= 3 ? best : 0;
}

function canMove(boardState: (TileData | null)[]): boolean {
  if (boardState.some((t) => t === null)) return true;
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const idx = y * GRID_SIZE + x;
      const value = boardState[idx]!.value;
      if (x < GRID_SIZE - 1 && boardState[idx + 1]!.value === value) return true;
      if (y < GRID_SIZE - 1 && boardState[idx + GRID_SIZE]!.value === value) return true;
    }
  }
  return false;
}

function addTile(boardState: (TileData | null)[], tileId: number): { board: (TileData | null)[]; tileId: number } {
  const empty: number[] = [];
  boardState.forEach((tile, idx) => {
    if (tile === null) empty.push(idx);
  });
  if (empty.length === 0) return { board: boardState, tileId };
  const idx = empty[Math.floor(Math.random() * empty.length)];
  const value = Math.random() < 0.9 ? 2 : 4;
  const newBoard = [...boardState];
  newBoard[idx] = { id: tileId + 1, idx, value, isNew: true };
  return { board: newBoard, tileId: tileId + 1 };
}

export const useGameStore = create<GameStore>((set, get) => ({
  boardState: Array(GRID_SIZE * GRID_SIZE).fill(null),
  enemies: [],
  gamePhase: 'PLAY',
  tileId: 0,
  playerHp: 100,
  playerMaxHp: 100,
  energy: 0,
  energyMax: 100,
  comboMeter: 0,
  comboRating: 'C',
  turnProgress: 0,
  turnTotal: 5,
  comboState: { streak: 0, last: null },
  direction: -1,
  moveCount: 0,

  move: (direction: number) => {
    const state = get();
    if (state.gamePhase !== 'PLAY') return;

    const vectors = [
      { x: -1, y: 0 },
      { x: 0, y: -1 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
    ];
    const vector = vectors[direction];
    const xs = vector.x > 0 ? [3, 2, 1, 0] : [0, 1, 2, 3];
    const ys = vector.y > 0 ? [3, 2, 1, 0] : [0, 1, 2, 3];

    const mergedIds: Record<number, boolean> = {};
    const mergedValues: number[] = [];
    const mergeAttacks: { value: number; idx: number }[] = [];
    let moved = false;
    const newBoard = [...state.boardState];

    ys.forEach((y) => {
      xs.forEach((x) => {
        const idx = y * GRID_SIZE + x;
        const tile = newBoard[idx];
        if (!tile) return;

        let targetIdx = idx;
        let currX = x;
        let currY = y;
        let mergeTarget: TileData | null = null;
        newBoard[idx] = null;

        while (true) {
          const nextX = currX + vector.x;
          const nextY = currY + vector.y;
          if (nextX < 0 || nextX >= GRID_SIZE || nextY < 0 || nextY >= GRID_SIZE) break;

          const nextIdx = nextY * GRID_SIZE + nextX;
          const target = newBoard[nextIdx];
          if (!target) {
            targetIdx = nextIdx;
            currX = nextX;
            currY = nextY;
            continue;
          }
          if (target.value === tile.value && !mergedIds[target.id]) {
            mergeTarget = target;
            targetIdx = nextIdx;
          }
          break;
        }

        if (mergeTarget) {
          moved = true;
          mergeTarget = { ...mergeTarget, value: mergeTarget.value * 2, isMerged: true };
          mergedValues.push(mergeTarget.value);
          mergeAttacks.push({ value: mergeTarget.value, idx: targetIdx });
          mergedIds[mergeTarget.id] = true;
          newBoard[targetIdx] = mergeTarget;
          return;
        }

        newBoard[targetIdx] = { ...tile, idx: targetIdx, isNew: false, isMerged: false };
        if (targetIdx !== idx) {
          moved = true;
        }
      });
    });

    if (!moved) return;

    const mergeCount = mergedValues.length;
    const newStreak = mergeCount ? state.comboState.streak + 1 : 0;
    const sequenceLength = detectSequenceCombo(mergedValues);
    const score =
      newStreak * 10 +
      Math.max(0, mergeCount - 1) * 25 +
      (sequenceLength ? sequenceLength * 20 : 0);

    let kind = '';
    if (sequenceLength) kind = 'CS';
    else if (mergeCount > 1) kind = 'CM';
    else if (newStreak > 1) kind = 'CC';

    const newComboMeter = Math.min(180, state.comboMeter + score);
    const newComboRating = comboLevel(newComboMeter);

    const comboLast: ComboState = {
      value: score,
      streak: newStreak,
      mergeCount,
      sequenceLength,
      kind,
      rating: newComboRating,
      mergedValues: mergedValues.slice(),
    };

    const { board: boardAfterAdd, tileId: newTileId } = addTile(newBoard, state.tileId);

    let newEnemies = [...state.enemies];
    let newEnergy = state.energy;
    let newPlayerHp = state.playerHp;

    mergeAttacks
      .slice()
      .sort((a, b) => a.idx - b.idx)
      .forEach((attack) => {
        const front = getFrontActiveEnemies(newEnemies);
        const target = front[0];
        if (!target) return;

        const damage = Math.max(
          1,
          Math.round(attack.value * comboMultiplier(newComboRating))
        );

        const idx = newEnemies.indexOf(target);
        if (idx === -1) return;

        const updated = { ...target, hp: Math.max(0, target.hp - damage) };
        if (updated.hp <= 0 && !updated.dead) {
          updated.dead = true;
        }
        newEnemies = newEnemies.map((e, i) => (i === idx ? updated : e));
        newEnergy = Math.min(state.energyMax, newEnergy + Math.min(16, Math.log2(attack.value) * 2.2));
      });

    newEnemies = compactEnemies(newEnemies);

    let newTurnProgress = state.turnProgress + 1;
    if (newTurnProgress >= state.turnTotal) {
      const front = getFrontActiveEnemies(newEnemies);
      let totalDamage = 0;
      front.forEach((e) => {
        totalDamage += e.attack;
      });
      newPlayerHp = Math.max(0, newPlayerHp - totalDamage);
      newTurnProgress = 0;
    }

    const newPhase = canMove(boardAfterAdd) ? 'PLAY' : 'OVER';

    set({
      boardState: boardAfterAdd,
      enemies: newEnemies,
      gamePhase: newPhase,
      tileId: newTileId,
      playerHp: newPlayerHp,
      energy: newEnergy,
      comboMeter: newComboMeter,
      comboRating: newComboRating,
      turnProgress: newTurnProgress,
      comboState: { streak: newStreak, last: comboLast },
      direction,
      moveCount: state.moveCount + 1,
    });
  },

  resetGame: () => {
    const enemies = generateEnemies();
    let board: (TileData | null)[] = Array(GRID_SIZE * GRID_SIZE).fill(null);
    let tid = 0;
    const r1 = addTile(board, tid);
    board = r1.board;
    tid = r1.tileId;
    const r2 = addTile(board, tid);
    board = r2.board;
    tid = r2.tileId;

    set({
      boardState: board,
      enemies,
      gamePhase: 'PLAY',
      tileId: tid,
      playerHp: 100,
      playerMaxHp: 100,
      energy: 0,
      energyMax: 100,
      comboMeter: 0,
      comboRating: 'C',
      turnProgress: 0,
      turnTotal: 5,
      comboState: { streak: 0, last: null },
      direction: -1,
      moveCount: 0,
    });
  },

  setDirection: (dir: number) => set({ direction: dir }),
}));
