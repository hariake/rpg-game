import { useGame } from '../hooks/useGameState';

export default function DiceResult() {
  const { state } = useGame();
  const result = state.diceResult;

  if (!result) return null;

  const label = result.stat.toUpperCase().slice(0, 3);

  return (
    <div className={`dice-result ${result.success ? 'success' : 'failure'}`}>
      Rolled {result.roll} + {result.modifier} {label} = {result.total} vs DC {result.dc} — {result.success ? 'Success!' : 'Failed!'}
    </div>
  );
}
