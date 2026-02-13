import { useScenes } from '../hooks/useScenes';
import { useGame } from '../hooks/useGameState';

export default function ChoicesPanel() {
  const { handleChoice, getVisibleChoices } = useScenes();
  const { state } = useGame();

  const choices = getVisibleChoices();

  // Disable all choices while dice is rolling
  const diceRolling = state.diceResult !== null;

  return (
    <footer className="choices-panel">
      <div className="choices-container">
        {choices.map((choice, i) => {
          const statLabel = choice.check
            ? ` [${choice.check.stat.toUpperCase().slice(0, 3)} check]`
            : '';

          const label = choice.disabledReason
            ? `${choice.text} (${choice.disabledReason})`
            : `${choice.text}${statLabel}`;

          return (
            <button
              key={i}
              className="choice-btn"
              style={{ animationDelay: `${i * 0.05}s` }}
              disabled={!choice.enabled || diceRolling}
              onClick={() => handleChoice(choice)}
            >
              {label}
            </button>
          );
        })}
      </div>
    </footer>
  );
}
