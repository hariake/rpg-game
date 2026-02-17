import { useGame } from '../hooks/useGameState';

export default function QuestModal() {
  const { state, dispatch } = useGame();

  if (state.modalOpen !== 'quests') return null;

  const close = () => dispatch({ type: 'SET_MODAL', modal: null });

  return (
    <div className="modal" onClick={close}>
      <div className="quest-log-modal" onClick={e => e.stopPropagation()}>
        <div className="quest-log-header">
          <h3>Quest Log</h3>
          <span className="quest-count">{state.quests.length} / 10</span>
          <button className="inv-close-btn" onClick={close}>X</button>
        </div>

        <div className="quest-log-content">
          {state.quests.length === 0 && (
            <div className="no-quests">No active quests</div>
          )}

          {state.quests.map(quest => (
            <div
              key={quest.id}
              className={`quest-entry ${quest.completed ? 'completed' : ''} ${quest.turnedIn ? 'turned-in' : ''}`}
            >
              <h4>{quest.title}</h4>
              {quest.description && (
                <div className="quest-description">{quest.description}</div>
              )}

              <div className="quest-objectives">
                {quest.objectives.map((obj, i) => (
                  <div key={i} className="quest-objective">
                    <span className="objective-label">{obj.label}</span>
                    <span className="objective-progress">
                      {obj.current} / {obj.required}
                    </span>
                    <div className="progress-bar">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.min((obj.current / obj.required) * 100, 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {quest.turnedIn && (
                <div className="quest-status quest-turned-in">Completed</div>
              )}
              {quest.completed && !quest.turnedIn && quest.mustReturn && (
                <div className="quest-status quest-return">Return to quest giver</div>
              )}
              {quest.completed && !quest.turnedIn && !quest.mustReturn && (
                <div className="quest-status quest-auto-done">Rewards Claimed</div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
