import { useGame } from '../hooks/useGameState';
import { useEffect, useState } from 'react';
import DiceResult from './DiceResult';
import QuestOfferModal from './QuestOfferModal';

export default function DialogueOverlay({ onChoice }) {
  const { state, dispatch } = useGame();
  const { dialogue, diceResult } = state;
  const [showQuestOffer, setShowQuestOffer] = useState(false);

  // Reset quest offer when dialogue changes
  useEffect(() => {
    setShowQuestOffer(false);
  }, [dialogue]);

  useEffect(() => {
    if (!dialogue) return;

    const handleKey = (e) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        if (dialogue.choices && dialogue.choices.length > 0) return; // Don't close if choices are showing
        if (dialogue.onClose) {
          dialogue.onClose();
        } else {
          dispatch({ type: 'CLEAR_DIALOGUE' });
          dispatch({ type: 'CLEAR_DICE_RESULT' });
        }
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [dialogue, dispatch]);

  if (!dialogue) return null;

  const handleClose = () => {
    if (dialogue.onClose) {
      dialogue.onClose();
    } else {
      dispatch({ type: 'CLEAR_DIALOGUE' });
      dispatch({ type: 'CLEAR_DICE_RESULT' });
    }
  };

  const hasQuestOffer = dialogue.questId && !state.quests.some(q => q.id === dialogue.questId);

  return (
    <>
      <div className="dialogue-overlay">
        <div className="dialogue-box">
          {hasQuestOffer && (
            <button
              className="quest-marker-btn"
              onClick={() => setShowQuestOffer(true)}
              title="View Quest"
            >
              !
            </button>
          )}

          <div className="dialogue-text">{dialogue.text}</div>

          {diceResult && <DiceResult />}

          {dialogue.choices && dialogue.choices.length > 0 ? (
            <div className="dialogue-choices">
              {dialogue.choices.map((choice, i) => (
                <button
                  key={i}
                  className="dialogue-choice-btn"
                  disabled={!choice.enabled}
                  title={choice.disabledReason || ''}
                  onClick={() => onChoice(choice)}
                >
                  {choice.text}
                  {choice.disabledReason && <span className="choice-disabled-reason"> ({choice.disabledReason})</span>}
                </button>
              ))}
              <button className="dialogue-choice-btn dialogue-close-btn" onClick={handleClose}>
                Close
              </button>
            </div>
          ) : (
            <div className="dialogue-continue">
              <button onClick={handleClose}>Continue</button>
              <span className="dialogue-hint">Press Enter or Space</span>
            </div>
          )}
        </div>
      </div>

      {showQuestOffer && dialogue.questId && (
        <QuestOfferModal
          questId={dialogue.questId}
          onClose={() => setShowQuestOffer(false)}
        />
      )}
    </>
  );
}
