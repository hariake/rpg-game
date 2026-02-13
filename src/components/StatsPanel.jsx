import { useGame } from '../hooks/useGameState';

const STAT_LABELS = {
  strength: 'STR',
  agility: 'AGI',
  intelligence: 'INT',
  vitality: 'VIT',
  luck: 'LCK',
};

function xpToNextLevel(level) {
  return level * 100;
}

export default function StatsPanel() {
  const { state, dispatch, getEffectiveStats } = useGame();
  const { player } = state;
  const effective = getEffectiveStats();
  const hpPercent = (player.hp.current / player.hp.max) * 100;
  const mpPercent = (player.mp.current / player.mp.max) * 100;
  const xpNeeded = xpToNextLevel(player.level);
  const xpPercent = (player.xp / xpNeeded) * 100;

  return (
    <div className="stats-panel">
      <h3>Stats</h3>
      <div className="hp-bar-container">
        <label>HP</label>
        <div className="bar">
          <div className="bar-fill" style={{ width: `${hpPercent}%` }} />
        </div>
        <span className="hp-text">{player.hp.current}/{player.hp.max}</span>
      </div>
      <div className="hp-bar-container">
        <label>MP</label>
        <div className="bar">
          <div className="bar-fill mp-bar" style={{ width: `${mpPercent}%` }} />
        </div>
        <span className="hp-text">{player.mp.current}/{player.mp.max}</span>
      </div>
      <div className="stats-list">
        {Object.entries(STAT_LABELS).map(([stat, label]) => {
          const base = player.stats[stat] || 0;
          const eff = effective[stat] || 0;
          const bonus = eff - base;
          return (
            <div key={stat} className="stat-item">
              <span className="stat-label">{label}</span>
              <span className="stat-item-right">
                <span className="stat-value">{eff}</span>
                {bonus > 0 && <span className="stat-bonus"> (+{bonus})</span>}
                {player.statPoints > 0 && (
                  <button
                    className="stat-plus-btn"
                    onClick={() => dispatch({ type: 'ALLOCATE_STAT', stat })}
                    title={`Add 1 ${label}`}
                  >+</button>
                )}
              </span>
            </div>
          );
        })}
      </div>
      {(effective.armor || 0) > 0 && (
        <div className="armor-display">Armor: {effective.armor}</div>
      )}
      {player.statPoints > 0 && (
        <div className="stat-points-display">{player.statPoints} point{player.statPoints !== 1 ? 's' : ''} available</div>
      )}
      <div className="level-display">
        <span>Lvl {player.level}</span>
        <div className="xp-bar-container">
          <div className="bar xp-bar-outer">
            <div className="bar-fill xp-bar" style={{ width: `${xpPercent}%` }} />
          </div>
          <span className="xp-text">{player.xp}/{xpNeeded} XP</span>
        </div>
      </div>
    </div>
  );
}
