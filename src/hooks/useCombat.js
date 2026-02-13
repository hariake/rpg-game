import { useCallback } from 'react';
import { useGame, getItemDef } from './useGameState';
import enemiesData from '../data/enemies.json';
import skillsData from '../data/skills.json';

// Build lookup maps
const ENEMY_DEFS = {};
for (const e of enemiesData) ENEMY_DEFS[e.id] = e;

const SKILL_DEFS = {};
for (const s of skillsData) SKILL_DEFS[s.id] = s;

export function getSkillDef(id) {
  return SKILL_DEFS[id];
}

function roll(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function calculateDamage(attackerStrength, multiplier = 1) {
  const base = attackerStrength + roll(1, 6);
  return Math.max(1, Math.floor(base * multiplier));
}

function applyArmor(damage, armor) {
  return Math.max(1, damage - armor);
}

function checkDodge(agility) {
  // 2% dodge chance per AGI point
  const dodgeChance = Math.min(agility * 2, 60); // cap at 60%
  return Math.random() * 100 < dodgeChance;
}

export function useCombat() {
  const { state, dispatch, getEffectiveStats } = useGame();
  const combat = state.combat;

  const startCombat = useCallback((enemyId, victoryScene, defeatScene, enemyPosition = null) => {
    const enemyDef = ENEMY_DEFS[enemyId];
    if (!enemyDef) {
      console.error(`Enemy not found: ${enemyId}`);
      return;
    }
    dispatch({
      type: 'START_COMBAT',
      combat: {
        enemy: {
          id: enemyDef.id,
          name: enemyDef.name,
          hp: enemyDef.hp,
          maxHp: enemyDef.hp,
          stats: { ...enemyDef.stats },
          skills: enemyDef.skills || [],
          loot: enemyDef.loot || { guaranteed: [], random: [], rareDrops: [] },
          xp: enemyDef.xp || 0,
          gold: enemyDef.gold || null,
          statusEffects: [],
        },
        enemyPosition, // Store enemy position for loot chest placement
        turnPhase: 'player',
        log: [{ text: `A ${enemyDef.name} appears!`, type: 'info' }],
        playerStatusEffects: [],
        playerDefending: false,
        victoryScene,
        defeatScene,
      },
    });
  }, [dispatch]);

  const addLog = useCallback((message) => {
    if (!combat) return;
    dispatch({
      type: 'UPDATE_COMBAT',
      updates: { log: [...combat.log, message] },
    });
  }, [combat, dispatch]);

  const processStatusEffects = useCallback((effects, targetName) => {
    const messages = [];
    const remaining = [];

    for (const effect of effects) {
      if (effect.type === 'stun') {
        messages.push({ text: `${targetName} is stunned!`, type: 'status' });
        if (effect.turnsLeft > 1) {
          remaining.push({ ...effect, turnsLeft: effect.turnsLeft - 1 });
        }
      } else if (effect.type === 'poison') {
        messages.push({ text: `Poison deals ${effect.damage} damage to ${targetName}.`, type: 'status' });
        if (effect.turnsLeft > 1) {
          remaining.push({ ...effect, turnsLeft: effect.turnsLeft - 1 });
        }
      }
    }

    return { messages, remaining, poisonDamage: effects.filter(e => e.type === 'poison').reduce((sum, e) => sum + (e.damage || 0), 0), isStunned: effects.some(e => e.type === 'stun') };
  }, []);

  const doEnemyTurn = useCallback((currentCombat, currentPlayerHp) => {
    const enemy = currentCombat.enemy;
    const log = [...currentCombat.log];
    const playerStats = getEffectiveStats();

    // Process enemy status effects
    const enemyStatus = processStatusEffects(enemy.statusEffects, enemy.name);
    log.push(...enemyStatus.messages);
    const newEnemyHp = enemy.hp - enemyStatus.poisonDamage;

    // Check if enemy died from status effects
    if (newEnemyHp <= 0) {
      log.push({ text: `${enemy.name} has been defeated!`, type: 'victory' });
      dispatch({
        type: 'UPDATE_COMBAT',
        updates: {
          enemy: { ...enemy, hp: 0, statusEffects: enemyStatus.remaining },
          log,
          turnPhase: 'result',
        },
      });
      return;
    }

    if (enemyStatus.isStunned) {
      log.push({ text: `${enemy.name} can't move!`, type: 'info' });
      dispatch({
        type: 'UPDATE_COMBAT',
        updates: {
          enemy: { ...enemy, hp: newEnemyHp, statusEffects: enemyStatus.remaining },
          log,
          turnPhase: 'player',
          playerDefending: false,
        },
      });
      return;
    }

    // Enemy picks an action
    let rawDamage = 0;
    let newPlayerStatusEffects = [...currentCombat.playerStatusEffects];

    if (enemy.skills.length > 0 && Math.random() < 0.4) {
      const skillId = enemy.skills[roll(0, enemy.skills.length - 1)];
      const skill = SKILL_DEFS[skillId];
      if (skill) {
        rawDamage = calculateDamage(enemy.stats.strength || 5, skill.multiplier || 1);
        log.push({ text: `${enemy.name} uses ${skill.name}!`, type: 'enemy' });

        if (skill.statusEffect) {
          newPlayerStatusEffects.push({
            type: skill.statusEffect.type,
            turnsLeft: skill.statusEffect.turns,
            damage: skill.statusEffect.damage || 0,
          });
          log.push({ text: `You are ${skill.statusEffect.type}ed!`, type: 'status' });
        }
      }
    } else {
      rawDamage = calculateDamage(enemy.stats.strength || 5);
      log.push({ text: `${enemy.name} attacks!`, type: 'enemy' });
    }

    // Check dodge
    if (checkDodge(playerStats.agility)) {
      log.push({ text: 'You dodge the attack!', type: 'info' });
      dispatch({
        type: 'UPDATE_COMBAT',
        updates: {
          enemy: { ...enemy, hp: newEnemyHp, statusEffects: enemyStatus.remaining },
          log,
          turnPhase: 'player',
          playerStatusEffects: newPlayerStatusEffects,
          playerDefending: false,
        },
      });
      return;
    }

    // Apply defending
    if (currentCombat.playerDefending) {
      rawDamage = Math.floor(rawDamage / 2);
      log.push({ text: 'Your defense absorbs some of the blow.', type: 'info' });
    }

    // Apply armor reduction
    const armor = playerStats.armor || 0;
    const damage = applyArmor(rawDamage, armor);
    if (armor > 0 && damage < rawDamage) {
      log.push({ text: `Armor absorbs ${rawDamage - damage} damage.`, type: 'info' });
    }

    log.push({ text: `You take ${damage} damage.`, type: 'damage' });

    const newHp = Math.max(currentPlayerHp - damage, 0);
    dispatch({ type: 'DAMAGE', amount: damage });

    if (newHp <= 0) {
      log.push({ text: 'You have been defeated...', type: 'defeat' });
      dispatch({
        type: 'UPDATE_COMBAT',
        updates: {
          enemy: { ...enemy, hp: newEnemyHp, statusEffects: enemyStatus.remaining },
          log,
          turnPhase: 'result',
          playerStatusEffects: newPlayerStatusEffects,
          playerDefending: false,
        },
      });
      return;
    }

    dispatch({
      type: 'UPDATE_COMBAT',
      updates: {
        enemy: { ...enemy, hp: newEnemyHp, statusEffects: enemyStatus.remaining },
        log,
        turnPhase: 'player',
        playerStatusEffects: newPlayerStatusEffects,
        playerDefending: false,
      },
    });
  }, [dispatch, processStatusEffects, getEffectiveStats]);

  const playerAttack = useCallback(() => {
    if (!combat || combat.turnPhase !== 'player') return;

    const stats = getEffectiveStats();
    const log = [...combat.log];

    // Process player status effects first
    const playerStatus = processStatusEffects(combat.playerStatusEffects, 'You');
    log.push(...playerStatus.messages.map(m => ({ ...m, text: m.text.replace('You is', 'You are') })));

    if (playerStatus.poisonDamage > 0) {
      dispatch({ type: 'DAMAGE', amount: playerStatus.poisonDamage });
    }

    if (playerStatus.isStunned) {
      log.push({ text: "You can't move!", type: 'status' });
      dispatch({
        type: 'UPDATE_COMBAT',
        updates: { log, playerStatusEffects: playerStatus.remaining, turnPhase: 'enemy' },
      });
      setTimeout(() => doEnemyTurn(
        { ...combat, log, playerStatusEffects: playerStatus.remaining, playerDefending: false },
        state.player.hp.current - playerStatus.poisonDamage
      ), 800);
      return;
    }

    const damage = calculateDamage(stats.strength);
    const newEnemyHp = Math.max(combat.enemy.hp - damage, 0);

    log.push({ text: `You attack for ${damage} damage!`, type: 'player' });

    if (newEnemyHp <= 0) {
      log.push({ text: `${combat.enemy.name} has been defeated!`, type: 'victory' });
      dispatch({
        type: 'UPDATE_COMBAT',
        updates: {
          enemy: { ...combat.enemy, hp: 0 },
          log,
          turnPhase: 'result',
          playerStatusEffects: playerStatus.remaining,
        },
      });
      return;
    }

    dispatch({
      type: 'UPDATE_COMBAT',
      updates: {
        enemy: { ...combat.enemy, hp: newEnemyHp },
        log,
        turnPhase: 'enemy',
        playerStatusEffects: playerStatus.remaining,
      },
    });

    setTimeout(() => doEnemyTurn(
      { ...combat, enemy: { ...combat.enemy, hp: newEnemyHp }, log, playerStatusEffects: playerStatus.remaining, playerDefending: false },
      state.player.hp.current - playerStatus.poisonDamage
    ), 800);
  }, [combat, dispatch, getEffectiveStats, processStatusEffects, doEnemyTurn, state.player.hp.current]);

  const playerDefend = useCallback(() => {
    if (!combat || combat.turnPhase !== 'player') return;

    const log = [...combat.log];

    // Process player status effects
    const playerStatus = processStatusEffects(combat.playerStatusEffects, 'You');
    log.push(...playerStatus.messages.map(m => ({ ...m, text: m.text.replace('You is', 'You are') })));

    if (playerStatus.poisonDamage > 0) {
      dispatch({ type: 'DAMAGE', amount: playerStatus.poisonDamage });
    }

    if (playerStatus.isStunned) {
      log.push({ text: "You can't move!", type: 'status' });
      dispatch({
        type: 'UPDATE_COMBAT',
        updates: { log, playerStatusEffects: playerStatus.remaining, turnPhase: 'enemy' },
      });
      setTimeout(() => doEnemyTurn(
        { ...combat, log, playerStatusEffects: playerStatus.remaining, playerDefending: false },
        state.player.hp.current - playerStatus.poisonDamage
      ), 800);
      return;
    }

    log.push({ text: 'You take a defensive stance.', type: 'player' });

    dispatch({
      type: 'UPDATE_COMBAT',
      updates: { log, turnPhase: 'enemy', playerDefending: true, playerStatusEffects: playerStatus.remaining },
    });

    setTimeout(() => doEnemyTurn(
      { ...combat, log, playerDefending: true, playerStatusEffects: playerStatus.remaining },
      state.player.hp.current - playerStatus.poisonDamage
    ), 800);
  }, [combat, dispatch, processStatusEffects, doEnemyTurn, state.player.hp.current]);

  const playerUseSkill = useCallback((skillId) => {
    if (!combat || combat.turnPhase !== 'player') return;
    const skill = SKILL_DEFS[skillId];
    if (!skill) return;
    if (state.player.mp.current < skill.mpCost) return;

    const stats = getEffectiveStats();
    const log = [...combat.log];

    // Process player status effects
    const playerStatus = processStatusEffects(combat.playerStatusEffects, 'You');
    log.push(...playerStatus.messages.map(m => ({ ...m, text: m.text.replace('You is', 'You are') })));

    if (playerStatus.poisonDamage > 0) {
      dispatch({ type: 'DAMAGE', amount: playerStatus.poisonDamage });
    }

    if (playerStatus.isStunned) {
      log.push({ text: "You can't move!", type: 'status' });
      dispatch({
        type: 'UPDATE_COMBAT',
        updates: { log, playerStatusEffects: playerStatus.remaining, turnPhase: 'enemy' },
      });
      setTimeout(() => doEnemyTurn(
        { ...combat, log, playerStatusEffects: playerStatus.remaining, playerDefending: false },
        state.player.hp.current - playerStatus.poisonDamage
      ), 800);
      return;
    }

    dispatch({ type: 'SPEND_MP', amount: skill.mpCost });
    log.push({ text: `You use ${skill.name}!`, type: 'player' });

    let newEnemyHp = combat.enemy.hp;
    let newEnemyStatus = [...combat.enemy.statusEffects];

    if (skill.type === 'attack' || skill.type === 'attack_status') {
      const damage = calculateDamage(stats.strength, skill.multiplier || 1);
      newEnemyHp = Math.max(newEnemyHp - damage, 0);
      log.push({ text: `It deals ${damage} damage!`, type: 'player' });
    }

    if (skill.type === 'heal') {
      dispatch({ type: 'HEAL', amount: skill.healAmount });
      log.push({ text: `You recover ${skill.healAmount} HP.`, type: 'heal' });
    }

    if (skill.statusEffect) {
      newEnemyStatus.push({
        type: skill.statusEffect.type,
        turnsLeft: skill.statusEffect.turns,
        damage: skill.statusEffect.damage || 0,
      });
      log.push({ text: `${combat.enemy.name} is ${skill.statusEffect.type}ed!`, type: 'status' });
    }

    if (newEnemyHp <= 0) {
      log.push({ text: `${combat.enemy.name} has been defeated!`, type: 'victory' });
      dispatch({
        type: 'UPDATE_COMBAT',
        updates: {
          enemy: { ...combat.enemy, hp: 0, statusEffects: newEnemyStatus },
          log,
          turnPhase: 'result',
          playerStatusEffects: playerStatus.remaining,
        },
      });
      return;
    }

    dispatch({
      type: 'UPDATE_COMBAT',
      updates: {
        enemy: { ...combat.enemy, hp: newEnemyHp, statusEffects: newEnemyStatus },
        log,
        turnPhase: 'enemy',
        playerStatusEffects: playerStatus.remaining,
      },
    });

    setTimeout(() => doEnemyTurn(
      { ...combat, enemy: { ...combat.enemy, hp: newEnemyHp, statusEffects: newEnemyStatus }, log, playerStatusEffects: playerStatus.remaining, playerDefending: false },
      state.player.hp.current - playerStatus.poisonDamage
    ), 800);
  }, [combat, dispatch, getEffectiveStats, processStatusEffects, doEnemyTurn, state.player.hp.current]);

  const playerUseItem = useCallback((itemId) => {
    if (!combat || combat.turnPhase !== 'player') return;
    const def = getItemDef(itemId);
    if (!def || !def.usable) return;

    const log = [...combat.log];
    log.push({ text: `You use ${def.name}.`, type: 'player' });

    if (def.effect?.heal) {
      dispatch({ type: 'HEAL', amount: def.effect.heal });
      log.push({ text: `You recover ${def.effect.heal} HP.`, type: 'heal' });
    }
    if (def.effect?.restoreMp) {
      dispatch({ type: 'RESTORE_MP', amount: def.effect.restoreMp });
      log.push({ text: `You recover ${def.effect.restoreMp} MP.`, type: 'heal' });
    }

    dispatch({ type: 'REMOVE_ITEM', itemId });

    dispatch({
      type: 'UPDATE_COMBAT',
      updates: { log, turnPhase: 'enemy' },
    });

    setTimeout(() => doEnemyTurn(
      { ...combat, log, playerDefending: false },
      state.player.hp.current + (def.effect?.heal || 0)
    ), 800);
  }, [combat, dispatch, doEnemyTurn, state.player.hp.current]);

  const endCombat = useCallback(() => {
    if (!combat) return;

    const playerWon = combat.enemy.hp <= 0;

    if (playerWon) {
      // Award XP
      if (combat.enemy.xp) {
        dispatch({ type: 'ADD_XP', amount: combat.enemy.xp });
      }
      // Award gold
      if (combat.enemy.gold) {
        const goldAmount = roll(combat.enemy.gold.min, combat.enemy.gold.max);
        dispatch({ type: 'ADD_GOLD', amount: goldAmount });
      }

      // Process loot and add to container
      const lootItems = [];
      const enemyLoot = combat.enemy.loot || { guaranteed: [], random: [], rareDrops: [] };

      // Guaranteed drops
      for (const lootEntry of enemyLoot.guaranteed || []) {
        const qty = roll(lootEntry.minQty || 1, lootEntry.maxQty || 1);
        lootItems.push({ itemId: lootEntry.itemId, quantity: qty });
      }

      // Random drops
      for (const lootEntry of enemyLoot.random || []) {
        if (Math.random() < lootEntry.chance) {
          const qty = roll(lootEntry.minQty || 1, lootEntry.maxQty || 1);
          lootItems.push({ itemId: lootEntry.itemId, quantity: qty });
        }
      }

      // Rare drops
      for (const lootEntry of enemyLoot.rareDrops || []) {
        if (Math.random() < lootEntry.chance) {
          const qty = roll(lootEntry.minQty || 1, lootEntry.maxQty || 1);
          lootItems.push({ itemId: lootEntry.itemId, quantity: qty });
        }
      }

      // Add gold as an item in the container (for display/looting purposes)
      if (combat.enemy.gold && lootItems.length > 0) {
        // Gold is awarded immediately, not added to container
        // But we could add a visual indicator or message
      }

      // Spawn loot container if there are any items
      if (lootItems.length > 0 && combat.enemyPosition) {
        dispatch({
          type: 'ADD_LOOT_TO_CONTAINER',
          mapId: state.currentMap,
          x: combat.enemyPosition.x,
          y: combat.enemyPosition.y,
          items: lootItems,
        });
      } else if (lootItems.length > 0) {
        // No position available, add directly to inventory (fallback for scene-based combat)
        for (const item of lootItems) {
          for (let i = 0; i < item.quantity; i++) {
            dispatch({ type: 'ADD_ITEM', itemId: item.itemId });
          }
        }
      }

      // Update quest progress for kill objectives
      const enemyId = combat.enemy.id;
      for (const quest of state.quests) {
        if (quest.completed || quest.turnedIn) continue;
        quest.objectives.forEach((obj, objIdx) => {
          if (obj.type === 'kill' && obj.enemyId === enemyId && obj.current < obj.required) {
            dispatch({
              type: 'UPDATE_QUEST_PROGRESS',
              questId: quest.id,
              objectiveIndex: objIdx,
              amount: 1,
            });
          }
        });
      }
    }

    const scene = playerWon ? combat.victoryScene : combat.defeatScene;

    dispatch({ type: 'END_COMBAT' });

    // Navigate to result scene
    if (scene) {
      // Small delay so screen transition is visible
      setTimeout(() => {
        // We need to import goToScene logic but to keep it simple,
        // we dispatch GO_TO_SCENE directly. Scene effects are handled by useScenes.
        dispatch({ type: 'GO_TO_SCENE', sceneId: scene });
      }, 100);
    }
  }, [combat, dispatch, state.quests, state.currentMap]);

  return {
    combat,
    startCombat,
    playerAttack,
    playerDefend,
    playerUseSkill,
    playerUseItem,
    endCombat,
  };
}
