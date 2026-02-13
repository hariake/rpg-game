import { useMemo, useCallback } from 'react';
import { useGame, getItemDef } from './useGameState';
import { useCombat } from './useCombat';
import introScenes from '../data/scenes/intro.json';
import forestScenes from '../data/scenes/forest.json';

function rollD20() {
  return Math.floor(Math.random() * 20) + 1;
}

export function useScenes() {
  const { state, dispatch, getEffectiveStats, hasItem } = useGame();
  const { startCombat } = useCombat();

  const sceneMap = useMemo(() => {
    const map = {};
    for (const scene of [...introScenes, ...forestScenes]) {
      map[scene.id] = scene;
    }
    return map;
  }, []);

  const currentScene = sceneMap[state.currentScene] || null;

  const processEffects = useCallback((effects) => {
    if (!effects) return;

    if (effects.setFlag) {
      dispatch({ type: 'SET_FLAG', flags: effects.setFlag });
    }
    if (effects.giveItem) {
      const items = Array.isArray(effects.giveItem) ? effects.giveItem : [effects.giveItem];
      items.forEach(id => dispatch({ type: 'ADD_ITEM', itemId: id }));
    }
    if (effects.removeItem) {
      const items = Array.isArray(effects.removeItem) ? effects.removeItem : [effects.removeItem];
      items.forEach(id => dispatch({ type: 'REMOVE_ITEM', itemId: id }));
    }
    if (effects.heal) {
      dispatch({ type: 'HEAL', amount: effects.heal });
    }
    if (effects.damage) {
      dispatch({ type: 'DAMAGE', amount: effects.damage });
    }
    if (effects.xp) {
      dispatch({ type: 'ADD_XP', amount: effects.xp });
    }
    if (effects.learnSkill) {
      dispatch({ type: 'LEARN_SKILL', skillId: effects.learnSkill });
    }
    if (effects.restoreMp) {
      dispatch({ type: 'RESTORE_MP', amount: effects.restoreMp });
    }
    if (effects.gold) {
      dispatch({ type: 'ADD_GOLD', amount: effects.gold });
    }
    // Combat trigger
    if (effects.combat) {
      setTimeout(() => {
        startCombat(effects.combat.enemyId, effects.combat.victoryScene, effects.combat.defeatScene);
      }, 500);
    }
  }, [dispatch, startCombat]);

  const goToScene = useCallback((sceneId) => {
    const scene = sceneMap[sceneId];
    if (!scene) {
      console.error(`Scene not found: ${sceneId}`);
      return;
    }
    dispatch({ type: 'CLEAR_DICE_RESULT' });
    dispatch({ type: 'GO_TO_SCENE', sceneId });
    if (scene.onEnter) {
      processEffects(scene.onEnter);
    }
  }, [sceneMap, dispatch, processEffects]);

  const handleChoice = useCallback((choice) => {
    if (choice.check) {
      const stats = getEffectiveStats();
      const statValue = stats[choice.check.stat] || 0;
      const roll = rollD20();
      const total = roll + statValue;
      const success = total >= choice.check.dc;

      dispatch({
        type: 'SET_DICE_RESULT',
        result: {
          roll,
          modifier: statValue,
          stat: choice.check.stat,
          dc: choice.check.dc,
          total,
          success,
        },
      });

      setTimeout(() => {
        if (choice.consumeItem && choice.requireItem) {
          dispatch({ type: 'REMOVE_ITEM', itemId: choice.requireItem });
        }
        goToScene(success ? choice.next : (choice.fail || choice.next));
      }, 1200);
    } else {
      if (choice.consumeItem && choice.requireItem) {
        dispatch({ type: 'REMOVE_ITEM', itemId: choice.requireItem });
      }
      goToScene(choice.next);
    }
  }, [dispatch, getEffectiveStats, goToScene]);

  const getVisibleChoices = useCallback(() => {
    if (!currentScene?.choices) return [];

    return currentScene.choices.map(choice => {
      if (choice.hidden) {
        const flagMet = !choice.requireFlag || state.flags[choice.requireFlag];
        const itemMet = !choice.requireItem || hasItem(choice.requireItem);
        if (!flagMet || !itemMet) return null;
      }

      let enabled = true;
      let disabledReason = null;

      if (!choice.hidden) {
        if (choice.requireItem && !hasItem(choice.requireItem)) {
          enabled = false;
          const def = getItemDef(choice.requireItem);
          disabledReason = `Requires: ${def ? def.name : choice.requireItem}`;
        }
        if (choice.requireFlag && !state.flags[choice.requireFlag]) {
          enabled = false;
        }
      }

      return { ...choice, enabled, disabledReason };
    }).filter(Boolean);
  }, [currentScene, state.flags, hasItem]);

  return {
    currentScene,
    goToScene,
    handleChoice,
    getVisibleChoices,
  };
}
