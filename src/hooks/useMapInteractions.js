import { useCallback } from 'react';
import { useGame, getItemDef } from './useGameState';
import { useCombat } from './useCombat';
import { getMapData } from '../components/MapCanvas';

function rollD20() {
  return Math.floor(Math.random() * 20) + 1;
}

export function useMapInteractions() {
  const { state, dispatch, getEffectiveStats, hasItem } = useGame();
  const { startCombat } = useCombat();
  const { currentMap, removedEntities, flags } = state;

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
    if (effects.gold) {
      dispatch({ type: 'ADD_GOLD', amount: effects.gold });
    }
    if (effects.learnSkill) {
      dispatch({ type: 'LEARN_SKILL', skillId: effects.learnSkill });
    }
    if (effects.restoreMp) {
      dispatch({ type: 'RESTORE_MP', amount: effects.restoreMp });
    }
    if (effects.removeTile) {
      dispatch({
        type: 'MODIFY_TILE',
        mapId: currentMap,
        x: effects.removeTile.x,
        y: effects.removeTile.y,
        newTile: effects.removeTile.newTile,
      });
    }
    if (effects.openShop) {
      dispatch({ type: 'CLEAR_DIALOGUE' });
      dispatch({ type: 'OPEN_SHOP', shopId: effects.openShop });
    }
  }, [dispatch, currentMap]);

  const handleStepOnTile = useCallback((x, y, isBump, fromX, fromY) => {
    const mapData = getMapData(currentMap);
    if (!mapData) return;

    // Find entity at position
    const entity = mapData.entities.find(
      e => e.x === x && e.y === y && !removedEntities.includes(e.id)
    );
    if (!entity) return;

    // For exit triggers (with connectionId or transition), only trigger when ENTERING the tile
    const isExitTrigger = entity.type === 'trigger' && (entity.connectionId || entity.transition);
    if (isExitTrigger && (fromX === undefined || fromY === undefined || (fromX === x && fromY === y))) {
      // Player spawned on this tile or is already standing on it, don't trigger exit
      return;
    }

    // --- Item pickup ---
    if (entity.type === 'item') {
      dispatch({ type: 'ADD_ITEM', itemId: entity.itemId });
      dispatch({ type: 'REMOVE_ENTITY', entityId: entity.id });
      if (entity.dialogue) {
        dispatch({ type: 'SET_DIALOGUE', dialogue: { text: entity.dialogue } });
      }
      return;
    }

    // --- Enemy encounter ---
    if (entity.type === 'enemy') {
      if (entity.dialogue) {
        dispatch({
          type: 'SET_DIALOGUE',
          dialogue: {
            text: entity.dialogue,
            onClose: () => {
              dispatch({ type: 'CLEAR_DIALOGUE' });
              dispatch({ type: 'REMOVE_ENTITY', entityId: entity.id });
              startCombat(entity.enemyId, null, null);
            },
          },
        });
      } else {
        dispatch({ type: 'REMOVE_ENTITY', entityId: entity.id });
        startCombat(entity.enemyId, null, null);
      }
      return;
    }

    // --- NPC interaction ---
    if (entity.type === 'npc') {
      // Check for quest turn-in
      const completedQuest = state.quests.find(q => {
        if (!q.completed || q.turnedIn) return false;
        // Check if this NPC has this quest (for turn-in)
        if (!entity.quests || !Array.isArray(entity.quests)) return false;
        return entity.quests.some(npcQuest => npcQuest.id === q.id && q.mustReturn !== false);
      });

      if (completedQuest) {
        const rewards = questToTurnIn.rewards || {};

        // Give rewards
        if (rewards.xp) dispatch({ type: 'ADD_XP', amount: rewards.xp });
        if (rewards.gold) dispatch({ type: 'ADD_GOLD', amount: rewards.gold });
        if (rewards.items) {
          for (const item of rewards.items) {
            const itemId = typeof item === 'string' ? item : item.itemId;
            const quantity = typeof item === 'string' ? 1 : item.quantity;
            dispatch({ type: 'ADD_ITEM', itemId, quantity });
          }
        }

        dispatch({ type: 'TURN_IN_QUEST', questId: questToTurnIn.id });

        const rewardParts = [];
        if (rewards.xp) rewardParts.push(`${rewards.xp} XP`);
        if (rewards.gold) rewardParts.push(`${rewards.gold} gold`);
        if (rewards.items) {
          for (const item of rewards.items) {
            const itemId = typeof item === 'string' ? item : item.itemId;
            const def = getItemDef(itemId);
            rewardParts.push(def?.name || itemId);
          }
        }

        dispatch({
          type: 'SET_DIALOGUE',
          dialogue: {
            text: `${entity.name} nods approvingly.\n\n"Well done! You've completed the task. Here is your reward."\n\nYou receive: ${rewardParts.join(', ')}.`,
          },
        });
        return;
      }

      const choices = entity.choices?.map(choice => {
        if (choice.requireItem && !hasItem(choice.requireItem)) {
          const def = getItemDef(choice.requireItem);
          return { ...choice, enabled: false, disabledReason: `Requires: ${def?.name || choice.requireItem}` };
        }
        if (choice.requireGold && state.gold < choice.requireGold) {
          return { ...choice, enabled: false, disabledReason: `Not enough gold (need ${choice.requireGold})` };
        }
        return { ...choice, enabled: true };
      }) || [];

      // Add quest choices from NPC's quests array
      if (entity.quests && Array.isArray(entity.quests)) {
        for (const quest of entity.quests) {
          // Check if player already has this quest
          const alreadyHas = state.quests.some(q => q.id === quest.id);
          if (!alreadyHas && quest.title) {
            choices.push({
              text: quest.title,
              questChoice: true,
              questData: quest,
              enabled: true,
            });
          }
        }
      }

      dispatch({
        type: 'SET_DIALOGUE',
        dialogue: {
          text: entity.dialogue,
          choices: choices || [],
          entityId: entity.id,
        },
      });
      return;
    }

    // --- Trigger ---
    if (entity.type === 'trigger') {
      // Check if already triggered (one-time triggers)
      if (entity.once && removedEntities.includes(entity.id)) return;

      // Check if blocked by flag requirement
      if (entity.blockUntilFlag && !flags[entity.blockUntilFlag]) {
        // This is a blocking trigger (like bridge guardian)
        // Check if it has a stat check
        if (entity.check) {
          const stats = getEffectiveStats();
          const statValue = stats[entity.check.stat] || 0;
          const roll = rollD20();
          const total = roll + statValue;
          const success = total >= entity.check.dc;

          dispatch({
            type: 'SET_DICE_RESULT',
            result: { roll, modifier: statValue, stat: entity.check.stat, dc: entity.check.dc, total, success },
          });

          if (success) {
            processEffects(entity.successEffects);
            dispatch({ type: 'SET_DIALOGUE', dialogue: { text: entity.successDialogue } });
          } else {
            processEffects(entity.failEffects);
            dispatch({ type: 'SET_DIALOGUE', dialogue: { text: entity.failDialogue } });
          }
          return;
        }

        if (entity.dialogueBlocked) {
          dispatch({ type: 'SET_DIALOGUE', dialogue: { text: entity.dialogueBlocked } });
        }
        return;
      }

      // Check if requires an item (like locked bars)
      if (entity.requireItem) {
        if (!hasItem(entity.requireItem)) {
          if (entity.dialogueBlocked) {
            dispatch({ type: 'SET_DIALOGUE', dialogue: { text: entity.dialogueBlocked } });
          }
          return;
        }
        // Has the item — consume if needed
        if (entity.consumeItem) {
          dispatch({ type: 'REMOVE_ITEM', itemId: entity.requireItem });
        }
      }

      // Process effects
      if (entity.effects) {
        processEffects(entity.effects);
      }

      // Show dialogue
      if (entity.dialogue) {
        // Check for map transition (new connectionId system or old transition system)
        if (entity.connectionId && entity.targetMap) {
          // New connection ID system - find matching exit on target map
          const targetMapData = getMapData(entity.targetMap);
          const matchingExit = targetMapData?.entities?.find(
            e => e.connectionId === entity.connectionId && e.x !== undefined && e.y !== undefined
          );

          if (matchingExit) {
            dispatch({
              type: 'SET_DIALOGUE',
              dialogue: {
                text: entity.dialogue,
                onClose: () => {
                  dispatch({ type: 'CLEAR_DIALOGUE' });
                  dispatch({ type: 'SET_MAP', mapId: entity.targetMap, x: matchingExit.x, y: matchingExit.y });
                },
              },
            });
          } else {
            // No matching exit found - just show dialogue without transition option
            console.warn(`No exit found with connectionId "${entity.connectionId}" on map "${entity.targetMap}"`);
            dispatch({ type: 'SET_DIALOGUE', dialogue: { text: entity.dialogue + ' (Connection not found!)' } });
          }
        } else if (entity.transition) {
          // Old transition system (backwards compatibility)
          dispatch({
            type: 'SET_DIALOGUE',
            dialogue: {
              text: entity.dialogue,
              onClose: () => {
                dispatch({ type: 'CLEAR_DIALOGUE' });
                dispatch({ type: 'SET_MAP', mapId: entity.transition.map, x: entity.transition.x, y: entity.transition.y });
              },
            },
          });
        } else {
          dispatch({ type: 'SET_DIALOGUE', dialogue: { text: entity.dialogue } });
        }
      }

      // Mark one-time triggers as consumed
      if (entity.once) {
        dispatch({ type: 'REMOVE_ENTITY', entityId: entity.id });
      }
    }
  }, [currentMap, removedEntities, flags, dispatch, hasItem, processEffects, startCombat, getEffectiveStats]);

  const handleDialogueChoice = useCallback((choice) => {
    if (!choice.enabled) return;

    if (choice.consumeItem && choice.requireItem) {
      dispatch({ type: 'REMOVE_ITEM', itemId: choice.requireItem });
    }

    if (choice.effects) {
      processEffects(choice.effects);
    }

    if (choice.dialogue) {
      dispatch({ type: 'SET_DIALOGUE', dialogue: { text: choice.dialogue } });
    } else {
      dispatch({ type: 'CLEAR_DIALOGUE' });
    }
  }, [dispatch, processEffects]);

  return { handleStepOnTile, handleDialogueChoice };
}
