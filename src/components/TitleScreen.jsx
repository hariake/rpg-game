import { useGame } from '../hooks/useGameState';
import { useSaveLoad } from '../hooks/useSaveLoad';

export default function TitleScreen() {
  const { dispatch } = useGame();
  const { hasAutoSave, loadAutoSave } = useSaveLoad();

  const canContinue = hasAutoSave();

  return (
    <div className="title-screen">
      <h1 className="game-title">Realm of Shadows</h1>
      <p className="subtitle">A Dark Fantasy RPG</p>
      <div className="title-buttons">
        <button onClick={() => dispatch({ type: 'NEW_GAME' })}>
          New Game
        </button>
        <button
          disabled={!canContinue}
          onClick={() => {
            loadAutoSave();
          }}
        >
          Continue
        </button>
      </div>
    </div>
  );
}
