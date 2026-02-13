import { useGame, getQuestDef, getItemDef } from '../hooks/useGameState';

export default function QuestOfferModal({ questId, onClose }) {
  const { state, dispatch } = useGame();

  const questDef = getQuestDef(questId);
  if (!questDef) return null;

  const alreadyAccepted = state.quests.some(q => q.id === questId);
  const questsFull = state.quests.length >= 10;

  const handleAccept = () => {
    dispatch({ type: 'ACCEPT_QUEST', questId });
    dispatch({ type: 'CLEAR_DIALOGUE' });
    onClose();
  };

  return (
    <div className="modal" onClick={onClose}>
      <div className="quest-offer-modal" onClick={e => e.stopPropagation()}>
        <div className="quest-offer-header">
          <span className="quest-offer-icon">!</span>
          <h3>{questDef.title}</h3>
        </div>

        <div className="quest-offer-description">{questDef.description}</div>

        <div className="quest-offer-section">
          <h4>Objectives</h4>
          <ul className="quest-offer-objectives">
            {questDef.objectives.map((obj, i) => (
              <li key={i}>{obj.label}: 0 / {obj.required}</li>
            ))}
          </ul>
        </div>

        <div className="quest-offer-section">
          <h4>Rewards</h4>
          <div className="quest-rewards">
            {questDef.rewards.xp > 0 && <span>{questDef.rewards.xp} XP</span>}
            {questDef.rewards.gold > 0 && <span className="gold">{questDef.rewards.gold} Gold</span>}
            {questDef.rewards.items?.map(itemId => {
              const def = getItemDef(itemId);
              return <span key={itemId} className="item">{def?.name || itemId}</span>;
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
