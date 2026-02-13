import { useCallback, useEffect } from 'react';
import { useGame } from './useGameState';

const SAVE_PREFIX = 'rpg_save_';
const AUTO_SAVE_KEY = 'rpg_autosave_state';

export function useSaveLoad() {
  const { state, dispatch } = useGame();

  // Auto-save whenever scene changes
  useEffect(() => {
    if (state.screen === 'game' || state.screen === 'map') {
      const { diceResult, modalOpen, dialogue, ...saveable } = state;
      localStorage.setItem(AUTO_SAVE_KEY, JSON.stringify(saveable));
    }
  }, [state.currentScene, state.currentMap, state.playerPos, state.screen]);

  const hasAutoSave = useCallback(() => {
    return localStorage.getItem(AUTO_SAVE_KEY) !== null;
  }, []);

  const loadAutoSave = useCallback(() => {
    const data = localStorage.getItem(AUTO_SAVE_KEY);
    if (!data) return false;
    dispatch({ type: 'LOAD_STATE', state: JSON.parse(data) });
    return true;
  }, [dispatch]);

  const saveToSlot = useCallback((slotNum) => {
    const { diceResult, modalOpen, dialogue, ...saveable } = state;
    const saveData = {
      state: saveable,
      timestamp: Date.now(),
      sceneName: state.currentMap || state.currentScene,
      playerLevel: state.player.level,
    };
    localStorage.setItem(SAVE_PREFIX + slotNum, JSON.stringify(saveData));
  }, [state]);

  const loadFromSlot = useCallback((slotNum) => {
    const data = localStorage.getItem(SAVE_PREFIX + slotNum);
    if (!data) return false;
    const saveData = JSON.parse(data);
    dispatch({ type: 'LOAD_STATE', state: saveData.state });
    return true;
  }, [dispatch]);

  const getSlotInfo = useCallback((slotNum) => {
    const data = localStorage.getItem(SAVE_PREFIX + slotNum);
    if (!data) return null;
    const saveData = JSON.parse(data);
    return {
      timestamp: new Date(saveData.timestamp).toLocaleString(),
      sceneName: saveData.sceneName,
      playerLevel: saveData.playerLevel,
    };
  }, []);

  return { hasAutoSave, loadAutoSave, saveToSlot, loadFromSlot, getSlotInfo };
}
