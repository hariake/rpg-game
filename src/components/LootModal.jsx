import { useState, useRef } from 'react';
import { useGame, getItemDef } from '../hooks/useGameState';

export default function LootModal() {
  const { state, dispatch } = useGame();
  const [hoveredItem, setHoveredItem] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const modalRef = useRef(null);

  if (state.modalOpen !== 'loot' || !state.lootModalOpen) return null;

  const container = state.containers.find(c => c.id === state.lootModalOpen);
  if (!container) return null;

  const close = () => {
    setHoveredItem(null);
    dispatch({ type: 'CLOSE_LOOT_MODAL' });
  };

  const handleItemClick = (itemId) => {
    dispatch({
      type: 'TAKE_FROM_CONTAINER',
      containerId: container.id,
      itemId,
      quantity: 1,
    });
  };

  const handleTakeAll = () => {
    dispatch({
      type: 'TAKE_ALL_FROM_CONTAINER',
      containerId: container.id,
    });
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

  return (
    <div className="modal" onClick={close}>
      <div className="loot-modal" ref={modalRef} onClick={e => e.stopPropagation()}>
        <div className="loot-header">
          <h3>Loot</h3>
          <button className="loot-close-btn" onClick={close}>X</button>
        </div>

        <div className="loot-body">
          <div className="loot-items">
            {container.items.map(entry => {
              const def = getItemDef(entry.itemId);
              if (!def) return null;
              return (
                <div
                  key={entry.itemId}
                  className="loot-item-cell"
                  onClick={() => handleItemClick(entry.itemId)}
                  onMouseEnter={(e) => handleMouseEnter(entry.itemId, e)}
                  onMouseMove={handleMouseMove}
                  onMouseLeave={() => setHoveredItem(null)}
                >
                  {def.image ? (
                    <img className="loot-item-img" src={def.image} alt={def.name} />
                  ) : (
                    <span className="loot-item-name">{def.name}</span>
                  )}
                  {entry.quantity > 1 && (
                    <span className="loot-item-qty">x{entry.quantity}</span>
                  )}
                </div>
              );
            })}
            {container.items.length === 0 && (
              <div className="loot-empty">Container is empty</div>
            )}
          </div>
        </div>

        <div className="loot-footer">
          <button className="loot-take-all-btn" onClick={handleTakeAll}>
            Take All
          </button>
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
