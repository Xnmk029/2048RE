import { useEffect, useRef, useCallback } from 'react';
import GameCanvas from './components/GameCanvas';
import { useGameStore } from './store/gameStore';

const directionKeys: Record<string, number> = {
  ArrowLeft: 0,
  a: 0,
  A: 0,
  ArrowUp: 1,
  w: 1,
  W: 1,
  ArrowRight: 2,
  d: 2,
  D: 2,
  ArrowDown: 3,
  s: 3,
  S: 3,
};

function App() {
  const move = useGameStore((s) => s.move);
  const resetGame = useGameStore((s) => s.resetGame);
  const playerHp = useGameStore((s) => s.playerHp);
  const playerMaxHp = useGameStore((s) => s.playerMaxHp);
  const energy = useGameStore((s) => s.energy);
  const energyMax = useGameStore((s) => s.energyMax);
  const comboRating = useGameStore((s) => s.comboRating);
  const turnProgress = useGameStore((s) => s.turnProgress);
  const turnTotal = useGameStore((s) => s.turnTotal);
  const gamePhase = useGameStore((s) => s.gamePhase);
  const enemies = useGameStore((s) => s.enemies);
  const initialized = useRef(false);

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      resetGame();
    }
  }, [resetGame]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const direction = directionKeys[event.key];
      if (direction !== undefined) {
        if (event.key.indexOf('Arrow') === 0) event.preventDefault();
        move(direction);
      }
      if (event.key === 'r' || event.key === 'R') {
        resetGame();
      }
    },
    [move, resetGame]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const hpPercent = playerMaxHp ? (playerHp / playerMaxHp) * 100 : 0;
  const energyPercent = energyMax ? (energy / energyMax) * 100 : 0;

  const rows: Record<string, typeof enemies> = { A: [], B: [], C: [] };
  enemies.forEach((e) => {
    if (rows[e.row]) rows[e.row].push(e);
  });

  return (
    <div className="game-shell">
      <section className="func-panel func-left">
        <div className="func-panel-inner" />
      </section>

      <section className="enemies-area">
        <div className="enemies-grid">
          {(['A', 'B', 'C'] as const).map((rowKey) => {
            const rowEnemies = rows[rowKey].filter((e) => !e.dead);
            if (rowEnemies.length === 0) return null;
            return (
              <div key={rowKey} className={`enemy-row row-${rowKey === 'A' ? 'top' : rowKey === 'B' ? 'mid' : 'bot'}`}>
                {rowEnemies.map((enemy, i) => {
                  const hpPct = enemy.maxHp ? (enemy.hp / enemy.maxHp) * 100 : 0;
                  return (
                    <div key={`${rowKey}-${i}`} className="enemy-unit">
                      <div className="enemy-atk">ATK {enemy.attack}</div>
                      <div className="enemy-cube">
                        <div className="enemy-hp-fill" style={{ width: `${hpPct}%` }} />
                        <div className="enemy-hp-text">
                          <span>{enemy.hp}</span>
                        </div>
                        <div className="enemy-hp-text-fill" style={{ '--enemy-hp-width': '52px' } as React.CSSProperties}>
                          <span>{enemy.hp}</span>
                        </div>
                      </div>
                      <div className="enemy-label">ROW-{enemy.row}</div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </section>

      <section className="func-panel func-right">
        <div className="func-panel-inner" />
      </section>

      <section className="hp-area">
        <div className="bar-label">HP</div>
        <div className="bar-container bar-left">
          <div className="trapezoid-bar">
            <div className="bar-ghost-fill" style={{ height: `${hpPercent}%` }} />
            <div className="bar-live-fill" style={{ height: `${hpPercent}%` }} />
            <svg className="trapezoid-border" viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon points="0,0 100,0 66,100 34,100" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth=".8" />
            </svg>
          </div>
          <div className="bar-value">{Math.round(playerHp)}/{playerMaxHp}</div>
        </div>
      </section>

      <section className="board-area">
        <div className="wave-bar-wrapper">
          <div className="wave-bar-track">
            <div className="wave-bar-segments">
              {Array.from({ length: turnTotal }).map((_, i) => (
                <div key={i} className={`wave-segment${i < turnProgress ? ' active' : ''}`} />
              ))}
            </div>
          </div>
        </div>
        <GameCanvas />
        <div className="board-overlay">
          <div className="combo-rating">{comboRating}</div>
          {gamePhase === 'OVER' && <div className="game-over">GAME OVER</div>}
        </div>
      </section>

      <section className="shield-area">
        <div className="bar-label">ENERGY</div>
        <div className="bar-container bar-right">
          <div className="trapezoid-bar">
            <div className="bar-ghost-fill" style={{ height: `${energyPercent}%` }} />
            <div className="bar-live-fill" style={{ height: `${energyPercent}%` }} />
            <svg className="trapezoid-border" viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon points="0,0 100,0 66,100 34,100" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth=".8" />
            </svg>
          </div>
          <div className="bar-value">{Math.round(energy)}/{energyMax}</div>
        </div>
      </section>

      <section className="skills-area">
        <div className="skills-label">SKILLS</div>
        <div className="skills-row">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skill-box" data-skill={i}>
              <div className="skill-face front" />
              <div className="skill-face back" />
              <div className="skill-face top" />
              <div className="skill-face bottom" />
              <div className="skill-face left" />
              <div className="skill-face right" />
              <div className="skill-cooldown-overlay" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default App;
