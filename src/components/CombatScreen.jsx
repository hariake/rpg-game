import { useState, useEffect, useRef } from 'react';
import { useGame, getItemDef } from '../hooks/useGameState';
import { useCombat, getSkillDef } from '../hooks/useCombat';

function EnemySprite({ enemyId, name }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      src={`/sprites/enemy/${enemyId}.png`}
      alt={name}
      className="combat-enemy-sprite"
      onError={() => setFailed(true)}
    />
  );
}

function FloatingDamage({ amount, target }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setVisible(false), 900);
    return () => clearTimeout(t);
  }, []);
  if (!visible) return null;
  const isHeal = amount < 0;
  return (
    <div className={`floating-damage ${target} ${isHeal ? 'heal' : ''}`}>
      {isHeal ? `+${Math.abs(amount)}` : `-${amount}`}
    </div>
  );
}

export default function CombatScreen() {
  const { state } = useGame();
  const { combat, playerAttack, playerDefend, playerUseSkill, playerUseItem, endCombat } = useCombat();
  const [subMenu, setSubMenu] = useState(null);
  const logRef = useRef(null);

  // Track HP for damage detection
  const prevEnemyHp = useRef(null);
  const prevPlayerHp = useRef(null);
  const [enemyShake, setEnemyShake] = useState(false);
  const [playerShake, setPlayerShake] = useState(false);
  const [damages, setDamages] = useState([]);
  const damageKey = useRef(0);

  // Auto-scroll combat log
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [combat?.log]);

  // Detect damage
  useEffect(() => {
    if (!combat) return;
    const { enemy } = combat;
    const playerHp = state.player.hp.current;

    if (prevEnemyHp.current !== null && enemy.hp < prevEnemyHp.current) {
      const dmg = prevEnemyHp.current - enemy.hp;
      setEnemyShake(true);
      damageKey.current++;
      setDamages(d => [...d, { id: damageKey.current, amount: dmg, target: 'enemy' }]);
      setTimeout(() => setEnemyShake(false), 400);
    }

    if (prevPlayerHp.current !== null && playerHp < prevPlayerHp.current) {
      const dmg = prevPlayerHp.current - playerHp;
      setPlayerShake(true);
      damageKey.current++;
      setDamages(d => [...d, { id: damageKey.current, amount: dmg, target: 'player' }]);
      setTimeout(() => setPlayerShake(false), 400);
    }

    if (prevPlayerHp.current !== null && playerHp > prevPlayerHp.current) {
      const heal = playerHp - prevPlayerHp.current;
      damageKey.current++;
      setDamages(d => [...d, { id: damageKey.current, amount: -heal, target: 'player' }]);
    }

    prevEnemyHp.current = enemy.hp;
    prevPlayerHp.current = playerHp;
  }, [combat?.enemy?.hp, state.player?.hp?.current]);

  // Clean up old damage floaters
  useEffect(() => {
    if (damages.length > 0) {
      const t = setTimeout(() => setDamages(d => d.slice(1)), 1000);
      return () => clearTimeout(t);
    }
  }, [damages]);

  if (!combat) return null;

  const { enemy, turnPhase, log, playerStatusEffects } = combat;
  const { player } = state;
  const enemyHpPercent = (enemy.hp / enemy.maxHp) * 100;
  const playerHpPercent = (player.hp.current / player.hp.max) * 100;
  const playerMpPercent = (player.mp.current / player.mp.max) * 100;
  const isPlayerTurn = turnPhase === 'player';
  const isResult = turnPhase === 'result';
  const playerWon = isResult && enemy.hp <= 0;

  const consumables = state.inventory.filter(entry => {
    const def = getItemDef(entry.itemId);
    return def && def.usable;
  });

  return (
    <div className="combat-screen">
      {/* Top: Arena with enemy and player side by side */}
      <div className="combat-arena">
        <div className={`combat-fighter combat-enemy ${enemyShake ? 'shake' : ''}`}>
          <EnemySprite enemyId={enemy.id} name={enemy.name} />
          <h2 className="combat-enemy-name">{enemy.name}</h2>
          <div className="combat-bar-container">
            <label>HP</label>
            <div className="bar combat-bar">
              <div className="bar-fill enemy-hp" style={{ width: `${enemyHpPercent}%` }} />
            </div>
            <span className="combat-bar-text">{enemy.hp}/{enemy.maxHp}</span>
          </div>
          {enemy.statusEffects.length > 0 && (
            <div className="combat-status-effects">
              {enemy.statusEffects.map((eff, i) => (
                <span key={i} className={`status-badge status-${eff.type}`}>
                  {eff.type.toUpperCase()} ({eff.turnsLeft})
                </span>
              ))}
            </div>
          )}
          {damages.filter(d => d.target === 'enemy').map(d => (
            <FloatingDamage key={d.id} amount={d.amount} target="enemy" />
          ))}
        </div>

        <div className="combat-vs">VS</div>

        <div className={`combat-fighter combat-player ${playerShake ? 'shake' : ''}`}>
          <h2 className="combat-player-name">{player.name || 'Hero'}</h2>
          <div className="combat-bar-container">
            <label>HP</label>
            <div className="bar combat-bar">
              <div className="bar-fill player-hp" style={{ width: `${playerHpPercent}%` }} />
            </div>
            <span className="combat-bar-text">{player.hp.current}/{player.hp.max}</span>
          </div>
          <div className="combat-bar-container">
            <label>MP</label>
            <div className="bar combat-bar">
              <div className="bar-fill player-mp" style={{ width: `${playerMpPercent}%` }} />
            </div>
            <span className="combat-bar-text">{player.mp.current}/{player.mp.max}</span>
          </div>
          {playerStatusEffects.length > 0 && (
            <div className="combat-status-effects">
              {playerStatusEffects.map((eff, i) => (
                <span key={i} className={`status-badge status-${eff.type}`}>
                  {eff.type.toUpperCase()} ({eff.turnsLeft})
                </span>
              ))}
            </div>
          )}
          {damages.filter(d => d.target === 'player').map(d => (
            <FloatingDamage key={d.id} amount={d.amount} target="player" />
          ))}
        </div>
      </div>

      {/* Combat Log */}
      <div className="combat-log" ref={logRef}>
        {log.map((msg, i) => {
          const text = typeof msg === 'string' ? msg : msg.text;
          const type = typeof msg === 'string' ? 'info' : msg.type;
          return (
            <div key={i} className={`combat-log-entry log-${type}`}>{text}</div>
          );
        })}
      </div>

      {/* Actions */}
      <div className="combat-actions">
        {isResult ? (
          <div className="combat-result">
            <p className={`combat-result-text ${playerWon ? 'victory' : 'defeat'}`}>
              {playerWon ? 'Victory!' : 'Defeated...'}
            </p>
            {playerWon && enemy.xp > 0 && (
              <p className="combat-result-xp">+{enemy.xp} XP</p>
            )}
            <button className="combat-btn" onClick={endCombat}>
              Continue
            </button>
          </div>
        ) : subMenu === 'skills' ? (
          <div className="combat-submenu">
            <div className="combat-submenu-header">
              <h4>Skills</h4>
              <button className="combat-btn small" onClick={() => setSubMenu(null)}>Back</button>
            </div>
            {player.skills.length === 0 ? (
              <p className="combat-empty">No skills learned yet.</p>
            ) : (
              player.skills.map(skillId => {
                const skill = getSkillDef(skillId);
                if (!skill) return null;
                const canAfford = player.mp.current >= skill.mpCost;
                return (
                  <button
                    key={skillId}
                    className="combat-btn skill-btn"
                    disabled={!isPlayerTurn || !canAfford}
                    onClick={() => { playerUseSkill(skillId); setSubMenu(null); }}
                    title={skill.description}
                  >
                    {skill.name} ({skill.mpCost} MP)
                  </button>
                );
              })
            )}
          </div>
        ) : subMenu === 'items' ? (
          <div className="combat-submenu">
            <div className="combat-submenu-header">
              <h4>Items</h4>
              <button className="combat-btn small" onClick={() => setSubMenu(null)}>Back</button>
            </div>
            {consumables.length === 0 ? (
              <p className="combat-empty">No usable items.</p>
            ) : (
              consumables.map(entry => {
                const def = getItemDef(entry.itemId);
                return (
                  <button
                    key={entry.itemId}
                    className="combat-btn item-btn"
                    disabled={!isPlayerTurn}
                    onClick={() => { playerUseItem(entry.itemId); setSubMenu(null); }}
                  >
                    {def.name} {entry.quantity > 1 ? `x${entry.quantity}` : ''}
                  </button>
                );
              })
            )}
          </div>
        ) : (
          <div className="combat-main-actions">
            <button className="combat-btn" disabled={!isPlayerTurn} onClick={playerAttack}>
              Attack
            </button>
            <button className="combat-btn" disabled={!isPlayerTurn} onClick={playerDefend}>
              Defend
            </button>
            <button className="combat-btn" disabled={!isPlayerTurn} onClick={() => setSubMenu('skills')}>
              Skills
            </button>
            <button className="combat-btn" disabled={!isPlayerTurn} onClick={() => setSubMenu('items')}>
              Items
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
