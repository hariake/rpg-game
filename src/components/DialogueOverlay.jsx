import { useGame } from '../hooks/useGameState';
import { useEffect, useState } from 'react';
import DiceResult from './DiceResult';
import QuestOfferModal from './QuestOfferModal';

export default function DialogueOverlay({ onChoice }) {
  const { state, dispatch } = useGame();
  const { dialogue, diceResult } = state;
  const [showQuestOffer, setShowQuestOffer] = useState(false);
  const [selectedQuest, setSelectedQuest] = useState(null);

  // Reset quest offer when dialogue changes
  useEffect(() => {
    setShowQuestOffer(false);
    setSelectedQuest(null);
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

  const handleChoice = (choice) => {
    // Check if this is a quest choice
    if (choice.questChoice && choice.questData) {
      setSelectedQuest(choice.questData);
      setShowQuestOffer(true);
      return;
    }
    onChoice(choice);
  };

  return (
    <>
      <div className="dialogue-overlay">
        <div className="dialogue-box">
          <div className="dialogue-text">{dialogue.text}</div>

          {diceResult && <DiceResult />}

          {dialogue.choices && dialogue.choices.length > 0 ? (
            <div className="dialogue-choices">
              {dialogue.choices.map((choice, i) => (
                <button
                  key={i}
                  className={`dialogue-choice-btn ${choice.questChoice ? 'quest-choice' : ''}`}
                  disabled={!choice.enabled}
                  title={choice.disabledReason || ''}
                  onClick={() => handleChoice(choice)}
                >
                  {choice.questChoice && <span className="quest-icon">!</span>}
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

      {showQuestOffer && selectedQuest && (
        <QuestOfferModal
          questData={selectedQuest}
          onClose={() => setShowQuestOffer(false)}
        />
      )}
    </>
  );
}
