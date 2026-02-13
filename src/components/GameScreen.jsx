import { useGame } from '../hooks/useGameState';
import ScenePanel from './ScenePanel';
import ChoicesPanel from './ChoicesPanel';
import StatsPanel from './StatsPanel';
import InventoryModal from './InventoryModal';
import SaveModal from './SaveModal';

export default function GameScreen() {
  const { dispatch } = useGame();

  return (
    <div className="game-screen">
      <header className="game-header">
        <h2 className="game-title-bar">Realm of Shadows</h2>
        <div className="header-buttons">
          <button onClick={() => dispatch({ type: 'SET_MODAL', modal: 'inventory' })}>Inventory</button>
          <button onClick={() => dispatch({ type: 'SET_MODAL', modal: 'save' })}>Save</button>
          <button onClick={() => dispatch({ type: 'SET_MODAL', modal: 'load' })}>Load</button>
          <button onClick={() => dispatch({ type: 'SET_SCREEN', screen: 'title' })}>Menu</button>
        </div>
      </header>

      <main className="game-main">
        <ScenePanel />
        <aside className="sidebar">
          <StatsPanel />
        </aside>
      </main>

      <ChoicesPanel />
      <SaveModal />
      <InventoryModal />
    </div>
  );
}
