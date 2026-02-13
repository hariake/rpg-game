import { createContext, useContext, useReducer, useCallback, useMemo } from 'react';
import itemsData from '../data/items.json';
import questsData from '../data/quests.json';

// Build item lookup map
const ITEM_DEFS = {};
for (const item of itemsData) {
  ITEM_DEFS[item.id] = item;
}

export function getItemDef(id) {
  return ITEM_DEFS[id];
}

// Build quest lookup map
const QUEST_DEFS = {};
for (const quest of questsData) {
  QUEST_DEFS[quest.id] = quest;
}

export function getQuestDef(id) {
  return QUEST_DEFS[id];
}

function calcMaxHp(vitality) {
  return 50 + vitality * 5;
}

function calcMaxMp(intelligence) {
  return 20 + intelligence * 3;
}

function xpToNextLevel(level) {
  return level * 100;
}

const DEFAULT_STATE = {
  screen: 'title', // 'title' | 'map' | 'game' | 'combat'
  player: {
    name: 'Hero',
    stats: { strength: 10, agility: 8, intelligence: 12, vitality: 10, luck: 5 },
    hp: { current: 100, max: 100 },
    mp: { current: 50, max: 50 },
    xp: 0,
    level: 1,
    statPoints: 0,
    skills: [], // Array of skill IDs
  },
  gold: 0,
  inventory: [],
  equipment: {
    head: null,
    chest: null,
    legs: null,
    boots: null,
    weapon: null,
    shield: null,
    ring: null,
    amulet: null,
  },
  currentScene: 'intro_wake_up',
  flags: {},
  history: [],
  diceResult: null,
  modalOpen: null, // null | 'save' | 'load' | 'inventory'
  combat: null,
  // Map state
  currentMap: 'dungeon',
  playerPos: { x: 3, y: 7 },
  facing: 'down',
  removedEntities: [], // IDs of entities that have been consumed (items picked up, enemies defeated, one-time triggers)
  modifiedTiles: [],   // { mapId, x, y, newTile } for tiles changed at runtime (e.g. unlocked bars)
  dialogue: null,      // { text, choices?, entityId? } — active dialogue overlay
  currentShop: null,   // shop ID when shop modal is open
  quests: [],          // active quests: [{ id, objectives: [{ ...def, current }], completed, turnedIn }]
  containers: [],     // loot containers: [{ id, mapId, x, y, items: [{ itemId, quantity }] }]
  lootModalOpen: null, // containerId when loot modal is open
};

function gameReducer(state, action) {
  switch (action.type) {
    case 'NEW_GAME':
      return { ...DEFAULT_STATE, screen: 'map' };

    case 'SET_SCREEN':
      return { ...state, screen: action.screen };

    case 'LOAD_STATE':
      return { ...action.state, screen: 'map', modalOpen: null, diceResult: null, combat: null, dialogue: null, currentShop: null };

    case 'GO_TO_SCENE':
      return {
        ...state,
        history: [...state.history, state.currentScene],
        currentScene: action.sceneId,
      };

    case 'SET_FLAG':
      return { ...state, flags: { ...state.flags, ...action.flags } };

    case 'ADD_ITEM': {
      const def = ITEM_DEFS[action.itemId];
      if (!def) return state;
      const existing = state.inventory.find(i => i.itemId === action.itemId);
      if (existing && def.stackable) {
        return {
          ...state,
          inventory: state.inventory.map(i =>
            i.itemId === action.itemId ? { ...i, quantity: i.quantity + (action.quantity || 1) } : i
          ),
        };
      }
      if (!existing) {
        return {
          ...state,
          inventory: [...state.inventory, { itemId: action.itemId, quantity: def.stackable ? (action.quantity || 1) : 1 }],
        };
      }
      return state;
    }

    case 'REMOVE_ITEM': {
      const idx = state.inventory.findIndex(i => i.itemId === action.itemId);
      if (idx === -1) return state;
      const qty = action.quantity || 1;
      const newQty = state.inventory[idx].quantity - qty;
      let newInventory;
      let newEquipment = { ...state.equipment };
      if (newQty <= 0) {
        newInventory = state.inventory.filter((_, i) => i !== idx);
        for (const [slot, equipped] of Object.entries(newEquipment)) {
          if (equipped === action.itemId) newEquipment[slot] = null;
        }
      } else {
        newInventory = state.inventory.map((item, i) =>
          i === idx ? { ...item, quantity: newQty } : item
        );
      }
      return { ...state, inventory: newInventory, equipment: newEquipment };
    }

    case 'EQUIP_ITEM': {
      const def = ITEM_DEFS[action.itemId];
      if (!def || !def.equippable) return state;
      const slot = def.type;
      if (!state.equipment.hasOwnProperty(slot)) return state;
      return { ...state, equipment: { ...state.equipment, [slot]: action.itemId } };
    }

    case 'UNEQUIP_SLOT':
      return { ...state, equipment: { ...state.equipment, [action.slot]: null } };

    case 'HEAL':
      return {
        ...state,
        player: {
          ...state.player,
          hp: {
            ...state.player.hp,
            current: Math.min(state.player.hp.current + action.amount, state.player.hp.max),
          },
        },
      };

    case 'DAMAGE':
      return {
        ...state,
        player: {
          ...state.player,
          hp: {
            ...state.player.hp,
            current: Math.max(state.player.hp.current - action.amount, 0),
          },
        },
      };

    case 'ADD_XP': {
      let newXp = state.player.xp + action.amount;
      let newLevel = state.player.level;
      let newStatPoints = state.player.statPoints;
      let needed = xpToNextLevel(newLevel);
      while (newXp >= needed) {
        newXp -= needed;
        newLevel++;
        newStatPoints += 3;
        needed = xpToNextLevel(newLevel);
      }
      // Recalc max HP/MP based on current stats
      const vit = state.player.stats.vitality;
      const int = state.player.stats.intelligence;
      const newMaxHp = calcMaxHp(vit);
      const newMaxMp = calcMaxMp(int);
      return {
        ...state,
        player: {
          ...state.player,
          xp: newXp,
          level: newLevel,
          statPoints: newStatPoints,
          // On level up, fully heal
          hp: { current: newLevel > state.player.level ? newMaxHp : state.player.hp.current, max: newMaxHp },
          mp: { current: newLevel > state.player.level ? newMaxMp : state.player.mp.current, max: newMaxMp },
        },
      };
    }

    case 'SPEND_MP':
      return {
        ...state,
        player: {
          ...state.player,
          mp: {
            ...state.player.mp,
            current: Math.max(state.player.mp.current - action.amount, 0),
          },
        },
      };

    case 'RESTORE_MP':
      return {
        ...state,
        player: {
          ...state.player,
          mp: {
            ...state.player.mp,
            current: Math.min(state.player.mp.current + action.amount, state.player.mp.max),
          },
        },
      };

    case 'LEARN_SKILL': {
      if (state.player.skills.includes(action.skillId)) return state;
      return {
        ...state,
        player: {
          ...state.player,
          skills: [...state.player.skills, action.skillId],
        },
      };
    }

    case 'START_COMBAT':
      return {
        ...state,
        screen: 'combat',
        combat: action.combat,
      };

    case 'UPDATE_COMBAT':
      return {
        ...state,
        combat: { ...state.combat, ...action.updates },
      };

    case 'END_COMBAT':
      return {
        ...state,
        screen: 'map',
        combat: null,
      };

    case 'ALLOCATE_STAT': {
      if (state.player.statPoints <= 0) return state;
      const stat = action.stat;
      if (!state.player.stats.hasOwnProperty(stat)) return state;
      const newStats = { ...state.player.stats, [stat]: state.player.stats[stat] + 1 };
      const newMaxHp = calcMaxHp(newStats.vitality);
      const newMaxMp = calcMaxMp(newStats.intelligence);
      return {
        ...state,
        player: {
          ...state.player,
          stats: newStats,
          statPoints: state.player.statPoints - 1,
          hp: { current: Math.min(state.player.hp.current + (stat === 'vitality' ? 5 : 0), newMaxHp), max: newMaxHp },
          mp: { current: Math.min(state.player.mp.current + (stat === 'intelligence' ? 3 : 0), newMaxMp), max: newMaxMp },
        },
      };
    }

    case 'ADD_GOLD':
      return { ...state, gold: state.gold + action.amount };

    case 'SPEND_GOLD': {
      if (state.gold < action.amount) return state;
      return { ...state, gold: state.gold - action.amount };
    }

    case 'SET_DICE_RESULT':
      return { ...state, diceResult: action.result };

    case 'CLEAR_DICE_RESULT':
      return { ...state, diceResult: null };

    case 'SET_MODAL':
      return { ...state, modalOpen: action.modal };

    // Map actions
    case 'MOVE_PLAYER':
      return { ...state, playerPos: { x: action.x, y: action.y }, facing: action.facing || state.facing };

    case 'SET_MAP':
      return { ...state, currentMap: action.mapId, playerPos: { x: action.x, y: action.y }, containers: state.containers.filter(c => c.mapId !== action.mapId) };

    case 'REMOVE_ENTITY':
      return { ...state, removedEntities: [...state.removedEntities, action.entityId] };

    case 'MODIFY_TILE':
      return {
        ...state,
        modifiedTiles: [...state.modifiedTiles, { mapId: action.mapId, x: action.x, y: action.y, newTile: action.newTile }],
      };

    case 'SET_DIALOGUE':
      return { ...state, dialogue: action.dialogue };

    case 'CLEAR_DIALOGUE':
      return { ...state, dialogue: null };

    case 'OPEN_SHOP':
      return { ...state, currentShop: action.shopId, modalOpen: 'shop' };

    case 'CLOSE_SHOP':
      return { ...state, currentShop: null, modalOpen: null };

    case 'ADD_LOOT_TO_CONTAINER': {
      const { mapId, x, y, items } = action;
      // Check if container exists at this position
      const existingContainerIndex = state.containers.findIndex(
        c => c.mapId === mapId && c.x === x && c.y === y
      );

      if (existingContainerIndex !== -1) {
        // Merge into existing container
        const existingContainer = state.containers[existingContainerIndex];
        const mergedItems = [...existingContainer.items];

        for (const newItem of items) {
          const existingItem = mergedItems.find(i => i.itemId === newItem.itemId);
          if (existingItem) {
            existingItem.quantity += newItem.quantity;
          } else {
            mergedItems.push({ ...newItem });
          }
        }

        return {
          ...state,
          containers: state.containers.map((c, idx) =>
            idx === existingContainerIndex
              ? { ...c, items: mergedItems }
              : c
          ),
        };
      }

      // Create new container
      const newContainer = {
        id: `container_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        mapId,
        x,
        y,
        items: [...items],
      };

      return {
        ...state,
        containers: [...state.containers, newContainer],
      };
    }

    case 'TAKE_FROM_CONTAINER': {
      const { containerId, itemId, quantity } = action;
      const container = state.containers.find(c => c.id === containerId);
      if (!container) return state;

      const containerItem = container.items.find(i => i.itemId === itemId);
      if (!containerItem || containerItem.quantity < quantity) return state;

      let newContainers = state.containers.map(c => {
        if (c.id !== containerId) return c;
        const newItems = c.items
          .map(i => i.itemId === itemId ? { ...i, quantity: i.quantity - quantity } : i)
          .filter(i => i.quantity > 0);
        return newItems.length === 0 ? null : { ...c, items: newItems };
      }).filter(Boolean);

      // Add item to inventory
      let newState = { ...state, containers: newContainers };
      newState = gameReducer(newState, { type: 'ADD_ITEM', itemId, quantity });

      // Close loot modal if container is empty
      const updatedContainer = newContainers.find(c => c.id === containerId);
      if (!updatedContainer && state.lootModalOpen === containerId) {
        newState.lootModalOpen = null;
      }

      return newState;
    }

    case 'TAKE_ALL_FROM_CONTAINER': {
      const { containerId } = action;
      const container = state.containers.find(c => c.id === containerId);
      if (!container) return state;

      let newState = { ...state };

      // Add all items to inventory
      for (const item of container.items) {
        newState = gameReducer(newState, { type: 'ADD_ITEM', itemId: item.itemId, quantity: item.quantity });
      }

      // Remove container
      newState.containers = newState.containers.filter(c => c.id !== containerId);
      newState.lootModalOpen = null;

      return newState;
    }

    case 'OPEN_LOOT_MODAL':
      return { ...state, lootModalOpen: action.containerId, modalOpen: 'loot' };

    case 'CLOSE_LOOT_MODAL':
      return { ...state, lootModalOpen: null, modalOpen: null };

    case 'CLEAR_MAP_CONTAINERS':
      return { ...state, containers: state.containers.filter(c => c.mapId !== action.mapId) };

    // Quest actions
    case 'ACCEPT_QUEST': {
      if (state.quests.some(q => q.id === action.questId)) return state;
      if (state.quests.length >= 10) return state;
      const questDef = QUEST_DEFS[action.questId];
      if (!questDef) return state;
      const activeQuest = {
        id: action.questId,
        objectives: questDef.objectives.map(obj => ({ ...obj, current: 0 })),
        completed: false,
        turnedIn: false,
      };
      return { ...state, quests: [...state.quests, activeQuest] };
    }

    case 'UPDATE_QUEST_PROGRESS': {
      let quests = state.quests.map(quest => {
        if (quest.id !== action.questId || quest.turnedIn) return quest;
        const objectives = quest.objectives.map((obj, idx) => {
          if (idx !== action.objectiveIndex) return obj;
          return { ...obj, current: Math.min(obj.current + action.amount, obj.required) };
        });
        const completed = objectives.every(obj => obj.current >= obj.required);
        return { ...quest, objectives, completed };
      });
      let newState = { ...state, quests };
      // Auto-complete quests with no turn-in NPC
      const updatedQuest = quests.find(q => q.id === action.questId);
      if (updatedQuest && updatedQuest.completed && !updatedQuest.turnedIn) {
        const qDef = QUEST_DEFS[action.questId];
        if (qDef && !qDef.turnIn) {
          newState = gameReducer(newState, { type: 'COMPLETE_QUEST', questId: action.questId });
        }
      }
      return newState;
    }

    case 'COMPLETE_QUEST': {
      const questDef = QUEST_DEFS[action.questId];
      if (!questDef) return state;
      let newState = {
        ...state,
        quests: state.quests.map(q =>
          q.id === action.questId ? { ...q, turnedIn: true } : q
        ),
      };
      if (questDef.rewards.xp) {
        newState = gameReducer(newState, { type: 'ADD_XP', amount: questDef.rewards.xp });
      }
      if (questDef.rewards.gold) {
        newState = gameReducer(newState, { type: 'ADD_GOLD', amount: questDef.rewards.gold });
      }
      if (questDef.rewards.items) {
        for (const itemId of questDef.rewards.items) {
          newState = gameReducer(newState, { type: 'ADD_ITEM', itemId });
        }
      }
      return newState;
    }

    case 'REMOVE_QUEST':
      return { ...state, quests: state.quests.filter(q => q.id !== action.questId) };

    default:
      return state;
  }
}

const GameContext = createContext(null);

export function GameProvider({ children }) {
  const [state, dispatch] = useReducer(gameReducer, DEFAULT_STATE);

  const getEffectiveStats = useCallback(() => {
    const base = { ...state.player.stats };
    let totalArmor = 0;
    for (const itemId of Object.values(state.equipment)) {
      if (!itemId) continue;
      const def = ITEM_DEFS[itemId];
      if (def?.stats) {
        for (const [stat, bonus] of Object.entries(def.stats)) {
          base[stat] = (base[stat] || 0) + bonus;
        }
      }
      if (def?.armor) {
        totalArmor += def.armor;
      }
    }
    base.armor = totalArmor;
    return base;
  }, [state.player.stats, state.equipment]);

  const hasItem = useCallback((itemId) => {
    return state.inventory.some(i => i.itemId === itemId && i.quantity > 0);
  }, [state.inventory]);

  const value = useMemo(() => ({
    state,
    dispatch,
    getEffectiveStats,
    hasItem,
  }), [state, dispatch, getEffectiveStats, hasItem]);

  return (
    <GameContext.Provider value={value}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) throw new Error('useGame must be used within GameProvider');
  return context;
}
