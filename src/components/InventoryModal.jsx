import { useState, useRef } from 'react';
import { useGame, getItemDef } from '../hooks/useGameState';

const SLOT_LABELS = {
  head: 'Head',
  chest: 'Chest',
  legs: 'Legs',
  boots: 'Boots',
  weapon: 'Weapon',
  shield: 'Shield',
  ring: 'Ring',
  amulet: 'Amulet',
};

const STAT_NAMES = {
  strength: 'STR',
  agility: 'AGI',
  intelligence: 'INT',
  vitality: 'VIT',
  luck: 'LCK',
};

export default function InventoryModal() {
  const { state, dispatch, getEffectiveStats } = useGame();
  const [hoveredItem, setHoveredItem] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const modalRef = useRef(null);

  if (state.modalOpen !== 'inventory') return null;

  const close = () => {
    setHoveredItem(null);
    dispatch({ type: 'SET_MODAL', modal: null });
  };

  const handleSlotClick = (slot) => {
    const equippedId = state.equipment[slot];
    if (equippedId) {
      dispatch({ type: 'UNEQUIP_SLOT', slot });
    }
  };

  const handleItemClick = (itemId) => {
    const def = getItemDef(itemId);
    if (!def) return;

    if (def.equippable) {
      const isEquipped = Object.values(state.equipment).includes(itemId);
      if (isEquipped) {
        dispatch({ type: 'UNEQUIP_SLOT', slot: def.type });
      } else {
        dispatch({ type: 'EQUIP_ITEM', itemId });
      }
    } else if (def.usable) {
      if (def.effect?.heal) {
        dispatch({ type: 'HEAL', amount: def.effect.heal });
      }
      if (def.effect?.restoreMp) {
        dispatch({ type: 'RESTORE_MP', amount: def.effect.restoreMp });
      }
      dispatch({ type: 'REMOVE_ITEM', itemId });
    }
  };

  const handleMouseEnter = (itemId, e) => {
    setHoveredItem(itemId);
    updateTooltipPos(e);
  };

  const handleMouseMove = (e) => {
    updateTooltipPos(e);
  };

  const updateTooltipPos = (e) => {
    if (!modalRef.current) return;
    const modalRect = modalRef.current.getBoundingClientRect();
    setTooltipPos({
      x: e.clientX - modalRect.left + 16,
      y: e.clientY - modalRect.top - 10,
    });
  };

  const hoveredDef = hoveredItem ? getItemDef(hoveredItem) : null;
  const effective = getEffectiveStats();
  const base = state.player.stats;

  // Collect total equipment bonuses
  const equipBonuses = {};
  for (const itemId of Object.values(state.equipment)) {
    if (!itemId) continue;
    const def = getItemDef(itemId);
    if (def?.stats) {
      for (const [stat, val] of Object.entries(def.stats)) {
        equipBonuses[stat] = (equipBonuses[stat] || 0) + val;
      }
    }
  }

  return (
    <div className="modal" onClick={close}>
      <div className="inventory-fullpage" ref={modalRef} onClick={e => e.stopPropagation()}>
        <div className="inv-header">
          <h3>Inventory</h3>
          <button className="inv-close-btn" onClick={close}>X</button>
        </div>

        <div className="inv-body">
          {/* LEFT SIDE: Equipment + Stats */}
          <div className="inv-left">
            <div className="inv-section-label">Equipment</div>
            <div className="character-equipment">
              <div className="silhouette-grid">
                <div className="silhouette-row">
                  <EquipSlot slot="head" equipment={state.equipment} onClick={handleSlotClick}
                    onHover={handleMouseEnter} onMove={handleMouseMove} onLeave={() => setHoveredItem(null)} />
                </div>
                <div className="silhouette-row">
                  <EquipSlot slot="weapon" equipment={state.equipment} onClick={handleSlotClick}
                    onHover={handleMouseEnter} onMove={handleMouseMove} onLeave={() => setHoveredItem(null)} />
                  <div className="silhouette-body">
                    <EquipSlot slot="chest" equipment={state.equipment} onClick={handleSlotClick}
                      onHover={handleMouseEnter} onMove={handleMouseMove} onLeave={() => setHoveredItem(null)} />
                  </div>
                  <EquipSlot slot="shield" equipment={state.equipment} onClick={handleSlotClick}
                    onHover={handleMouseEnter} onMove={handleMouseMove} onLeave={() => setHoveredItem(null)} />
                </div>
                <div className="silhouette-row">
                  <EquipSlot slot="legs" equipment={state.equipment} onClick={handleSlotClick}
                    onHover={handleMouseEnter} onMove={handleMouseMove} onLeave={() => setHoveredItem(null)} />
                </div>
                <div className="silhouette-row">
                  <EquipSlot slot="ring" equipment={state.equipment} onClick={handleSlotClick}
                    onHover={handleMouseEnter} onMove={handleMouseMove} onLeave={() => setHoveredItem(null)} />
                  <EquipSlot slot="boots" equipment={state.equipment} onClick={handleSlotClick}
                    onHover={handleMouseEnter} onMove={handleMouseMove} onLeave={() => setHoveredItem(null)} />
                  <EquipSlot slot="amulet" equipment={state.equipment} onClick={handleSlotClick}
                    onHover={handleMouseEnter} onMove={handleMouseMove} onLeave={() => setHoveredItem(null)} />
                </div>
              </div>
            </div>

            {/* Stats Summary */}
            <div className="inv-section-label">
              Stats
              {state.player.statPoints > 0 && (
                <span className="stat-points-display">{state.player.statPoints} pt{state.player.statPoints !== 1 ? 's' : ''}</span>
              )}
            </div>
            <div className="inv-stats">
              {Object.entries(STAT_NAMES).map(([stat, label]) => {
                const bonus = equipBonuses[stat] || 0;
                return (
                  <div key={stat} className="inv-stat-row">
                    <span className="inv-stat-label">{label}</span>
                    <span className="inv-stat-value">
                      {effective[stat] || 0}
                      {bonus > 0 && <span className="inv-stat-bonus"> (+{bonus})</span>}
                      {state.player.statPoints > 0 && (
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
              {(effective.armor || 0) > 0 && (
                <div className="inv-stat-row">
                  <span className="inv-stat-label">Armor</span>
                  <span className="inv-stat-value">{effective.armor}</span>
                </div>
              )}
            </div>

            {/* Player vitals */}
            <div className="inv-vitals">
              <div className="inv-vital-row">
                <span>HP</span>
                <span>{state.player.hp.current}/{state.player.hp.max}</span>
              </div>
              <div className="inv-vital-row">
                <span>MP</span>
                <span>{state.player.mp.current}/{state.player.mp.max}</span>
              </div>
              <div className="inv-vital-row">
                <span>Level</span>
                <span>{state.player.level}</span>
              </div>
              <div className="inv-vital-row">
                <span>XP</span>
                <span>{state.player.xp}</span>
              </div>
            </div>
          </div>

          {/* RIGHT SIDE: Bag + Gold */}
          <div className="inv-right">
            <div className="inv-section-label">
              Bag
              <span className="inv-gold">
                <span className="gold-icon">&#9679;</span> {state.gold}
              </span>
            </div>
            <div className="item-grid">
              {state.inventory.map(entry => {
                const def = getItemDef(entry.itemId);
                if (!def) return null;
                const isEquipped = Object.values(state.equipment).includes(entry.itemId);
                return (
                  <div
                    key={entry.itemId}
                    className={`item-grid-cell ${isEquipped ? 'equipped' : ''}`}
                    onClick={() => handleItemClick(entry.itemId)}
                    onMouseEnter={(e) => handleMouseEnter(entry.itemId, e)}
                    onMouseMove={handleMouseMove}
                    onMouseLeave={() => setHoveredItem(null)}
                  >
                    {def.image ? (
                      <img className="item-grid-img" src={def.image} alt={def.name} />
                    ) : (
                      <span className="item-grid-name">{def.name}</span>
                    )}
                    {def.stackable && entry.quantity > 1 && (
                      <span className="item-grid-qty">x{entry.quantity}</span>
                    )}
                    {isEquipped && <span className="item-grid-badge">E</span>}
                    {def.usable && <span className="item-grid-badge use">Use</span>}
                  </div>
                );
              })}
              {state.inventory.length === 0 && (
                <div className="item-grid-empty">No items yet</div>
              )}
            </div>
          </div>
        </div>

        {/* Floating Tooltip */}
        {hoveredDef && (
          <div className="item-floating-tooltip" style={{ left: tooltipPos.x, top: tooltipPos.y }}>
            {hoveredDef.image && (
              <img className="tooltip-img" src={hoveredDef.image} alt={hoveredDef.name} />
            )}
            <div className="tooltip-info">
              <strong>{hoveredDef.name}</strong>
              <p>{hoveredDef.description}</p>
              {hoveredDef.stats && (
                <p className="tooltip-stats">
                  {Object.entries(hoveredDef.stats).map(([stat, val]) => (
                    <span key={stat}>+{val} {stat.toUpperCase().slice(0, 3)} </span>
                  ))}
                </p>
              )}
              {hoveredDef.armor && <p className="tooltip-stats">Armor: {hoveredDef.armor}</p>}
              {hoveredDef.effect?.heal && <p className="tooltip-effect">Heals {hoveredDef.effect.heal} HP</p>}
              {hoveredDef.effect?.restoreMp && <p className="tooltip-effect">Restores {hoveredDef.effect.restoreMp} MP</p>}
              <p className="tooltip-type">{hoveredDef.type}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function EquipSlot({ slot, equipment, onClick, onHover, onMove, onLeave }) {
  const itemId = equipment[slot];
  const def = itemId ? getItemDef(itemId) : null;

  return (
    <div
      className={`equip-slot-box ${def ? 'filled' : 'empty'}`}
      onClick={() => onClick(slot)}
      onMouseEnter={def ? (e) => onHover(itemId, e) : undefined}
      onMouseMove={def ? onMove : undefined}
      onMouseLeave={def ? onLeave : undefined}
    >
      <span className="equip-slot-label">{SLOT_LABELS[slot]}</span>
      {def ? (
        def.image ? (
          <img className="equip-slot-img" src={def.image} alt={def.name} />
        ) : (
          <span className="equip-slot-item-name">{def.name}</span>
        )
      ) : (
        <span className="equip-slot-empty-icon">-</span>
      )}
    </div>
  );
}
