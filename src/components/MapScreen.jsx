import { useCallback, useEffect, useRef } from 'react';
import { useGame } from '../hooks/useGameState';
import { useMapMovement } from '../hooks/useMapMovement';
import { useMapInteractions } from '../hooks/useMapInteractions';
import { useEnemyAI } from '../hooks/useEnemyAI';
import { useCombat } from '../hooks/useCombat';
import MapCanvas, { getMapData } from './MapCanvas';
import StatsPanel from './StatsPanel';
import DialogueOverlay from './DialogueOverlay';
import InventoryModal from './InventoryModal';
import SaveModal from './SaveModal';
import ShopModal from './ShopModal';
import QuestModal from './QuestModal';
import LootModal from './LootModal';
import MiniMap from './MiniMap';

export default function MapScreen() {
  const { state, dispatch } = useGame();
  const { startCombat } = useCombat();
  const { handleStepOnTile, handleDialogueChoice } = useMapInteractions();

  // Handle loot container interaction
  const checkForLootContainer = useCallback((x, y) => {
    const container = state.containers.find(
      c => c.mapId === state.currentMap && c.x === x && c.y === y
    );
    if (container) {
      dispatch({ type: 'OPEN_LOOT_MODAL', containerId: container.id });
      return true;
    }
    return false;
  }, [state.containers, state.currentMap, dispatch]);

  // Handle interaction key (E) - check for loot at current position
  const handleInteract = useCallback(() => {
    // Check all adjacent tiles and current tile for containers
    const { x, y } = state.playerPos;
    const directions = [
      { dx: 0, dy: 0 },  // current tile
      { dx: -1, dy: 0 }, // left
      { dx: 1, dy: 0 },  // right
      { dx: 0, dy: -1 }, // up
      { dx: 0, dy: 1 },  // down
    ];

    for (const dir of directions) {
      if (checkForLootContainer(x + dir.dx, y + dir.dy)) {
        return;
      }
    }
  }, [state.playerPos, checkForLootContainer]);

  // Wrap handleStepOnTile to also check for loot containers
  const handleInteraction = useCallback((x, y, fromMovement, fromX, fromY) => {
    // First check if stepping on a loot container
    if (fromMovement && checkForLootContainer(x, y)) {
      return; // Don't process other interactions if loot container found
    }
    handleStepOnTile(x, y, fromMovement, fromX, fromY);
  }, [handleStepOnTile, checkForLootContainer]);

  const onEnemyCatchPlayer = useCallback((enemy) => {
    const enemyPosition = { x: enemy.x, y: enemy.y };
    if (enemy.dialogue) {
      dispatch({
        type: 'SET_DIALOGUE',
        dialogue: {
          text: enemy.dialogue,
          onClose: () => {
            dispatch({ type: 'CLEAR_DIALOGUE' });
            dispatch({ type: 'REMOVE_ENTITY', entityId: enemy.id });
            startCombat(enemy.entityId, null, null, enemyPosition);
          },
        },
      });
    } else {
      dispatch({ type: 'REMOVE_ENTITY', entityId: enemy.id });
      startCombat(enemy.entityId, null, null, enemyPosition);
    }
  }, [dispatch, startCombat]);

  const enemyPositions = useEnemyAI(onEnemyCatchPlayer);
  const { animPos } = useMapMovement(handleInteraction, enemyPositions, onEnemyCatchPlayer, handleInteract);

  // Check for triggers at spawn position when entering a map (e.g. wake-up text, entrance dialogues)
  const lastTriggeredMapRef = useRef(null);
  useEffect(() => {
    if (lastTriggeredMapRef.current !== state.currentMap) {
      lastTriggeredMapRef.current = state.currentMap;
      // Pass same position as fromX/fromY so exits don't trigger on spawn
      handleInteraction(state.playerPos.x, state.playerPos.y, false, state.playerPos.x, state.playerPos.y);
    }
  }, [state.currentMap, state.playerPos, handleInteraction]);

  const mapData = getMapData(state.currentMap);
  const mapName = mapData?.name || 'Unknown';

  return (
    <div className="map-screen">
      <header className="game-header">
        <h2 className="game-title-bar">Realm of Shadows</h2>
        <span className="map-name-label">{mapName}</span>
        <div className="header-buttons">
          <button onClick={() => dispatch({ type: 'SET_MODAL', modal: 'quests' })}>
            Quests
            {state.quests.some(q => q.completed && !q.turnedIn) && (
              <span className="notification-badge">!</span>
            )}
          </button>
          <button onClick={() => dispatch({ type: 'SET_MODAL', modal: 'inventory' })}>Inventory</button>
          <button onClick={() => dispatch({ type: 'SET_MODAL', modal: 'save' })}>Save</button>
          <button onClick={() => dispatch({ type: 'SET_MODAL', modal: 'load' })}>Load</button>
          <button onClick={() => dispatch({ type: 'SET_SCREEN', screen: 'title' })}>Menu</button>
        </div>
      </header>

      <main className="map-main">
        <div className="map-viewport">
          <MapCanvas animPos={animPos} enemyPositions={enemyPositions} />
          <MiniMap animPos={animPos} enemyPositions={enemyPositions} />
          {!state.dialogue && !state.modalOpen && (
            <div className="map-controls-hint">
              WASD or Arrow Keys to move | E to interact
            </div>
          )}
        </div>
        <aside className="sidebar">
          <StatsPanel />
        </aside>
      </main>

      <DialogueOverlay onChoice={handleDialogueChoice} />
      <InventoryModal />
      <SaveModal />
      <ShopModal />
      <QuestModal />
      <LootModal />
    </div>
  );
}
