import { useGame, getItemDef } from '../hooks/useGameState';

export default function QuestOfferModal({ questData, onClose }) {
  const { state, dispatch } = useGame();

  if (!questData) return null;

  const alreadyAccepted = state.quests.some(q => q.id === questData.id);
  const questsFull = state.quests.length >= 10;

  const handleAccept = () => {
    dispatch({ type: 'ACCEPT_NPC_QUEST', questData });
    dispatch({ type: 'CLEAR_DIALOGUE' });
    onClose();
  };

  // Format objectives for display
  const objectives = (questData.requirements || []).map(req => {
    if (req.type === 'item') {
      const itemDef = getItemDef(req.id);
      return { label: `Collect ${itemDef?.name || req.id}`, required: req.count };
    } else if (req.type === 'kill') {
      return { label: `Kill ${req.enemyId}`, required: req.count };
    } else if (req.type === 'gold') {
      return { label: `Have ${req.amount} gold`, required: req.amount };
    }
    return { label: 'Unknown objective', required: 1 };
  });

  const rewards = questData.rewards || {};

  return (
    <div className="modal" onClick={onClose}>
      <div className="quest-offer-modal" onClick={e => e.stopPropagation()}>
        <div className="quest-offer-header">
          <span className="quest-offer-icon">!</span>
          <h3>{questData.title}</h3>
        </div>

        <div className="quest-offer-description">{questData.description}</div>

        {objectives.length > 0 && (
          <div className="quest-offer-section">
            <h4>Objectives</h4>
            <ul className="quest-offer-objectives">
              {objectives.map((obj, i) => (
                <li key={i}>{obj.label}: 0 / {obj.required}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="quest-offer-section">
          <h4>Rewards</h4>
          <div className="quest-rewards">
            {rewards.xp > 0 && <span>{rewards.xp} XP</span>}
            {rewards.gold > 0 && <span className="gold">{rewards.gold} Gold</span>}
            {rewards.items?.map((item, i) => {
              const itemId = typeof item === 'string' ? item : item.itemId;
              const def = getItemDef(itemId);
              const qty = typeof item === 'string' ? 1 : item.quantity;
              return <span key={i} className="item">{def?.name || itemId}{qty > 1 ? ` x${qty}` : ''}</span>;
            })}
          </div>
        </div>

        <div className="quest-offer-buttons">
          {alreadyAccepted ? (
            <button disabled>Already Accepted</button>
          ) : questsFull ? (
            <button disabled>Quest Log Full</button>
          ) : (
            <button onClick={handleAccept}>Accept Quest</button>
          )}
          <button onClick={onClose}>Decline</button>
        </div>
      </div>
    </div>
  );
}
