import { useState } from 'react';
import { useGame, getItemDef } from '../hooks/useGameState';
import shopsData from '../data/shops.json';

const SHOPS = {};
for (const shop of shopsData) {
  SHOPS[shop.id] = shop;
}

export default function ShopModal() {
  const { state, dispatch } = useGame();
  const [hoveredItem, setHoveredItem] = useState(null);

  if (state.modalOpen !== 'shop' || !state.currentShop) return null;

  const shop = SHOPS[state.currentShop];
  if (!shop) return null;

  const close = () => {
    dispatch({ type: 'CLOSE_SHOP' });
  };

  const handleBuy = (itemId, price) => {
    if (state.gold < price) return;
    dispatch({ type: 'SPEND_GOLD', amount: price });
    dispatch({ type: 'ADD_ITEM', itemId });
  };

  const handleSell = (itemId) => {
    const def = getItemDef(itemId);
    if (!def) return;
    const sellPrice = Math.floor((def.price || 10) / 2);
    dispatch({ type: 'REMOVE_ITEM', itemId });
    dispatch({ type: 'ADD_GOLD', amount: sellPrice });
  };

  const hoveredDef = hoveredItem ? getItemDef(hoveredItem) : null;

  return (
    <div className="modal" onClick={close}>
      <div className="shop-fullpage" onClick={e => e.stopPropagation()}>
        <div className="shop-header">
          <h3>{shop.name}</h3>
          <div className="shop-gold">
            <span className="gold-icon">&#9679;</span> {state.gold} gold
          </div>
          <button className="inv-close-btn" onClick={close}>X</button>
        </div>

        <div className="shop-body">
          {/* BUY SIDE */}
          <div className="shop-panel">
            <div className="shop-panel-label">For Sale</div>
            <div className="shop-item-list">
              {shop.items.map(shopItem => {
                const def = getItemDef(shopItem.itemId);
                if (!def) return null;
                const canAfford = state.gold >= shopItem.price;
                return (
                  <div
                    key={shopItem.itemId}
                    className={`shop-item-row ${canAfford ? '' : 'cant-afford'}`}
                    onClick={() => canAfford && handleBuy(shopItem.itemId, shopItem.price)}
                    onMouseEnter={() => setHoveredItem(shopItem.itemId)}
                    onMouseLeave={() => setHoveredItem(null)}
                  >
                    <div className="shop-item-info">
                      {def.image ? (
                        <img className="shop-item-img" src={def.image} alt={def.name} />
                      ) : (
                        <span className="shop-item-icon">&#9670;</span>
                      )}
                      <span className="shop-item-name">{def.name}</span>
                    </div>
                    <span className="shop-item-price">
                      <span className="gold-icon">&#9679;</span> {shopItem.price}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* SELL SIDE */}
          <div className="shop-panel">
            <div className="shop-panel-label">Your Items</div>
            <div className="shop-item-list">
              {state.inventory.length === 0 && (
                <div className="shop-empty">No items to sell</div>
              )}
              {state.inventory.map(entry => {
                const def = getItemDef(entry.itemId);
                if (!def) return null;
                // Don't allow selling quest items
                if (def.type === 'quest') return null;
                const sellPrice = Math.floor((def.price || 10) / 2);
                const isEquipped = Object.values(state.equipment).includes(entry.itemId);
                return (
                  <div
                    key={entry.itemId}
                    className={`shop-item-row sellable ${isEquipped ? 'equipped-warn' : ''}`}
                    onClick={() => !isEquipped && handleSell(entry.itemId)}
                    onMouseEnter={() => setHoveredItem(entry.itemId)}
                    onMouseLeave={() => setHoveredItem(null)}
                  >
                    <div className="shop-item-info">
                      {def.image ? (
                        <img className="shop-item-img" src={def.image} alt={def.name} />
                      ) : (
                        <span className="shop-item-icon">&#9670;</span>
                      )}
                      <span className="shop-item-name">
                        {def.name}
                        {entry.quantity > 1 && ` x${entry.quantity}`}
                        {isEquipped && <span className="shop-equipped-tag"> [E]</span>}
                      </span>
                    </div>
                    <span className="shop-item-price sell-price">
                      <span className="gold-icon">&#9679;</span> {sellPrice}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Tooltip */}
        {hoveredDef && (
          <div className="shop-tooltip">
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
          </div>
        )}
      </div>
    </div>
  );
}
