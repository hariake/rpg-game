import { useState, useRef, useEffect, useCallback } from 'react';
import { TILE_SIZE, TILE_TYPES, DECORATION_TILES, getSprite } from '../data/tileTypes';
import dungeonMap from '../data/maps/dungeon.json';
import forestMap from '../data/maps/forest.json';
import arddiffMap from '../data/maps/arddiff.json';
import darkForestMap from '../data/maps/dark_forest.json';
import dungeonFloor1Map from '../data/maps/dungeon_floor1.json';
import dungeonFloor2Map from '../data/maps/dungeon_floor2.json';
import dungeonFloor3Map from '../data/maps/dungeon_floor3.json';
import dungeonFloor4Map from '../data/maps/dungeon_floor4.json';
import dungeonFloor5Map from '../data/maps/dungeon_floor5.json';
import enemiesData from '../data/enemies.json';

const MAPS = {
  dungeon: dungeonMap,
  forest: forestMap,
  arddiff: arddiffMap,
  dark_forest: darkForestMap,
  dungeon_floor1: dungeonFloor1Map,
  dungeon_floor2: dungeonFloor2Map,
  dungeon_floor3: dungeonFloor3Map,
  dungeon_floor4: dungeonFloor4Map,
  dungeon_floor5: dungeonFloor5Map,
};

const ENEMIES = enemiesData;

// NPC templates for the editor
const NPC_TEMPLATES = [
  {
    id: 'merchant',
    name: 'Merchant',
    dialogue: '"Greetings, traveler! Care to see my wares?"',
    choices: [],
  },
  {
    id: 'innkeeper',
    name: 'Innkeeper',
    dialogue: '"Welcome to the inn! Would you like a room?"',
    choices: [],
  },
  {
    id: 'blacksmith',
    name: 'Blacksmith',
    dialogue: '"Need a weapon forged? You\'ve come to the right place."',
    choices: [],
  },
  {
    id: 'armorer',
    name: 'Armorer',
    dialogue: '"Good protection keeps you alive. What can I get you?"',
    choices: [],
  },
  {
    id: 'alchemist',
    name: 'Alchemist',
    dialogue: '"Potions, salves, remedies — I have what you need."',
    choices: [],
  },
  {
    id: 'elder',
    name: 'Elder',
    dialogue: '"I sense great potential in you, young one."',
    choices: [],
  },
  {
    id: 'guard',
    name: 'Guard',
    dialogue: '"Halt! State your business."',
    choices: [],
  },
  {
    id: 'townsfolk',
    name: 'Townsfolk',
    dialogue: '"Hello there, stranger."',
    choices: [],
  },
];

const TOOLS = {
  TILES: 'tiles',
  TRIGGERS: 'triggers',
  ENEMIES: 'enemies',
  NPCS: 'npcs',
};

export default function Editor() {
  const [selectedMapId, setSelectedMapId] = useState('dungeon');
  const [mapData, setMapData] = useState(MAPS.dungeon);
  const [selectedTile, setSelectedTile] = useState(0);
  const [selectedEnemy, setSelectedEnemy] = useState(null);
  const [selectedNpc, setSelectedNpc] = useState(null);
  const [selectedNpcEntity, setSelectedNpcEntity] = useState(null); // For editing existing NPC
  const [tool, setTool] = useState(TOOLS.TILES);
  const [isDragging, setIsDragging] = useState(false);
  const [clickMenu, setClickMenu] = useState(null); // { x, y, screenX, screenY }
  const canvasRef = useRef(null);
  const [camera, setCamera] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [showConnections, setShowConnections] = useState(false);
  const [exitModal, setExitModal] = useState(null); // For creating bidirectional exits
  const [expandedCategories, setExpandedCategories] = useState(() => ({ ground: true, paths: true, water: true, structures: true, logWalls: true, roofs: true, decorations: true }));
  const [selectedTilePos, setSelectedTilePos] = useState(null); // {x, y} or null
  const [mapWidth, setMapWidth] = useState(mapData.width);
  const [mapHeight, setMapHeight] = useState(mapData.height);

  // Load map when selection changes
  useEffect(() => {
    const map = MAPS[selectedMapId];
    setMapData(JSON.parse(JSON.stringify(map))); // Deep copy to avoid mutations
    setCamera({ x: 0, y: 0 });
    setClickMenu(null);
    setSelectedTilePos(null);
    setMapWidth(map.width);
    setMapHeight(map.height);
  }, [selectedMapId]);

  // Get all triggers from current map
  const getTriggers = useCallback(() => {
    return mapData?.entities?.filter(e => e.type === 'trigger') || [];
  }, [mapData]);

  // Get player start position
  const getPlayerStart = useCallback(() => {
    return mapData?.playerStart || { x: 0, y: 0 };
  }, [mapData]);

  // Check if position has an exit trigger
  const getExitAt = useCallback((x, y) => {
    return getTriggers().find(t => t.x === x && t.y === y && (t.transition || t.connectionId));
  }, [getTriggers]);

  // Tile categories
  const TILE_CATEGORIES = {
    decorations: {
      name: '🌿 Decorations',
      tiles: [23], // goblin_tent - rendered on top of other tiles
    },
    ground: {
      name: 'Ground & Floor',
      tiles: [0, 3, 7, 34], // floor, grass, stone, dirt_floor
    },
    paths: {
      name: 'Paths',
      tiles: [6, 9, 10, 11, 12, 13, 14, 15], // path, corners, straights
    },
    water: {
      name: 'Water & Shore',
      tiles: [5, 15, 16, 17, 18, 19, 20, 21], // water, running water, shores, bridges
    },
    structures: {
      name: 'Structures',
      tiles: [1, 2, 4, 8], // wall, door, tree, bars
    },
    logWalls: {
      name: '🪵 Log Walls',
      tiles: [24, 25, 26, 27, 28, 29], // log_wall, log_wall_left, log_wall_right, log_wall_roof, log_wall_left_roof, log_wall_right_roof
    },
    roofs: {
      name: '🏠 Roofs',
      tiles: [30, 31, 32, 33], // straw_roof, straw_roof_left, straw_roof_right, straw_roof_top
    },
  };

  const toggleCategory = (category) => {
    setExpandedCategories(prev => ({
      ...prev,
      [category]: !prev[category],
    }));
  };

  // Get all enemies from current map
  const getEnemies = useCallback(() => {
    return mapData?.entities?.filter(e => e.type === 'enemy') || [];
  }, [mapData]);

  // Open exit creation modal
  const setExitTrigger = () => {
    if (!clickMenu) return;
    setExitModal({
      sourceMap: selectedMapId,
      sourceX: clickMenu.tileX,
      sourceY: clickMenu.tileY,
    });
    setClickMenu(null);
  };

  // Remove trigger at position
  const removeTrigger = () => {
    if (!clickMenu) return;
    const newEntities = (mapData.entities || []).filter(e => !(e.x === clickMenu.tileX && e.y === clickMenu.tileY));
    setMapData({ ...mapData, entities: newEntities });
    setClickMenu(null);
  };

  // Remove trigger at specific position
  const removeTriggerAt = (x, y) => {
    const newEntities = (mapData.entities || []).filter(e => !(e.x === x && e.y === y && e.type === 'trigger'));
    setMapData({ ...mapData, entities: newEntities });
  };

  // Add enemy at position
  const addEnemy = (tileX, tileY) => {
    if (!selectedEnemy) return;
    const newEnemy = {
      type: 'enemy',
      id: `enemy_${selectedEnemy}_${Date.now()}`,
      x: tileX,
      y: tileY,
      enemyId: selectedEnemy,
    };

    const newEntities = [...(mapData.entities || [])];
    // Remove existing enemy at this position
    const existingIndex = newEntities.findIndex(e => e.x === tileX && e.y === tileY && e.type === 'enemy');
    if (existingIndex >= 0) {
      newEntities.splice(existingIndex, 1);
    }
    newEntities.push(newEnemy);
    setMapData({ ...mapData, entities: newEntities });
  };

  // Remove enemy at position
  const removeEnemyAt = (x, y) => {
    const newEntities = (mapData.entities || []).filter(e => !(e.x === x && e.y === y && e.type === 'enemy'));
    setMapData({ ...mapData, entities: newEntities });
  };

  // Get all NPCs from current map
  const getNpcs = useCallback(() => {
    return mapData?.entities?.filter(e => e.type === 'npc') || [];
  }, [mapData]);

  // Add NPC at position
  const addNpc = (tileX, tileY, npcTemplate) => {
    const newNpc = {
      type: 'npc',
      id: npcTemplate.id,
      x: tileX,
      y: tileY,
      name: npcTemplate.name,
      dialogue: npcTemplate.dialogue || 'Hello there!',
      choices: npcTemplate.choices || [],
    };

    const newEntities = [...(mapData.entities || [])];
    // Remove existing NPC at this position
    const existingIndex = newEntities.findIndex(e => e.x === tileX && e.y === tileY && e.type === 'npc');
    if (existingIndex >= 0) {
      newEntities.splice(existingIndex, 1);
    }
    newEntities.push(newNpc);
    setMapData({ ...mapData, entities: newEntities });
  };

  // Remove NPC at position
  const removeNpcAt = (x, y) => {
    const newEntities = (mapData.entities || []).filter(e => !(e.x === x && e.y === y && e.type === 'npc'));
    setMapData({ ...mapData, entities: newEntities });
  };

  // Update NPC field
  const updateNpcField = (field, value) => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      newEntities[idx] = { ...newEntities[idx], [field]: value };
      setMapData({ ...mapData, entities: newEntities });
      // Force re-render by creating new reference
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  // Add a new choice to NPC
  const addNpcChoice = () => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      const npc = newEntities[idx];
      const choices = [...(npc.choices || [])];
      choices.push({ text: '', dialogue: '' });
      newEntities[idx] = { ...npc, choices };
      setMapData({ ...mapData, entities: newEntities });
      // Force re-render by creating new reference
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  // Update NPC choice
  const updateNpcChoice = (choiceIdx, field, value) => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      const npc = newEntities[idx];
      const choices = [...(npc.choices || [])];
      choices[choiceIdx] = { ...choices[choiceIdx], [field]: value };
      newEntities[idx] = { ...npc, choices };
      setMapData({ ...mapData, entities: newEntities });
      // Force re-render by creating new reference
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  // Update NPC choice effect
  const updateNpcChoiceEffect = (choiceIdx, effectKey, value) => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      const npc = newEntities[idx];
      const choices = [...(npc.choices || [])];
      const choice = { ...choices[choiceIdx] };
      choice.effects = { ...(choice.effects || {}), [effectKey]: value };
      choices[choiceIdx] = choice;
      newEntities[idx] = { ...npc, choices };
      setMapData({ ...mapData, entities: newEntities });
      // Force re-render by creating new reference
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  // Remove NPC choice
  const removeNpcChoice = (choiceIdx) => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      const npc = newEntities[idx];
      const choices = [...(npc.choices || [])];
      choices.splice(choiceIdx, 1);
      newEntities[idx] = { ...npc, choices };
      setMapData({ ...mapData, entities: newEntities });
      // Force re-render by creating new reference
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  // Add a new quest to NPC
  const addNpcQuest = () => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      const npc = newEntities[idx];
      const quests = [...(npc.quests || [])];
      quests.push({
        id: `quest_${Date.now()}`,
        title: '',
        description: '',
        requirements: [],
        mustReturn: true,
        rewards: { items: [], gold: 0, xp: 0 }
      });
      newEntities[idx] = { ...npc, quests };
      setMapData({ ...mapData, entities: newEntities });
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  // Update NPC quest
  const updateNpcQuest = (questIdx, field, value) => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      const npc = newEntities[idx];
      const quests = [...(npc.quests || [])];
      quests[questIdx] = { ...quests[questIdx], [field]: value };
      newEntities[idx] = { ...npc, quests };
      setMapData({ ...mapData, entities: newEntities });
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  // Update NPC quest requirement
  const updateNpcQuestRequirement = (questIdx, reqIdx, field, value) => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      const npc = newEntities[idx];
      const quests = [...(npc.quests || [])];
      const quest = { ...quests[questIdx] };
      const requirements = [...(quest.requirements || [])];
      requirements[reqIdx] = { ...requirements[reqIdx], [field]: value };
      quest.requirements = requirements;
      quests[questIdx] = quest;
      newEntities[idx] = { ...npc, quests };
      setMapData({ ...mapData, entities: newEntities });
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  // Add requirement to quest
  const addQuestRequirement = (questIdx) => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      const npc = newEntities[idx];
      const quests = [...(npc.quests || [])];
      const quest = { ...quests[questIdx] };
      const requirements = [...(quest.requirements || [])];
      requirements.push({ type: 'item', id: '', count: 1 });
      quest.requirements = requirements;
      quests[questIdx] = quest;
      newEntities[idx] = { ...npc, quests };
      setMapData({ ...mapData, entities: newEntities });
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  // Remove requirement from quest
  const removeQuestRequirement = (questIdx, reqIdx) => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      const npc = newEntities[idx];
      const quests = [...(npc.quests || [])];
      const quest = { ...quests[questIdx] };
      const requirements = [...(quest.requirements || [])];
      requirements.splice(reqIdx, 1);
      quest.requirements = requirements;
      quests[questIdx] = quest;
      newEntities[idx] = { ...npc, quests };
      setMapData({ ...mapData, entities: newEntities });
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  // Update NPC quest reward
  const updateNpcQuestReward = (questIdx, field, value) => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      const npc = newEntities[idx];
      const quests = [...(npc.quests || [])];
      const quest = { ...quests[questIdx] };
      quest.rewards = { ...(quest.rewards || {}), [field]: value };
      quests[questIdx] = quest;
      newEntities[idx] = { ...npc, quests };
      setMapData({ ...mapData, entities: newEntities });
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  // Add reward item to quest
  const addQuestRewardItem = (questIdx) => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      const npc = newEntities[idx];
      const quests = [...(npc.quests || [])];
      const quest = { ...quests[questIdx] };
      const rewards = { ...(quest.rewards || {}) };
      const items = [...(rewards.items || [])];
      items.push({ itemId: '', quantity: 1 });
      rewards.items = items;
      quest.rewards = rewards;
      quests[questIdx] = quest;
      newEntities[idx] = { ...npc, quests };
      setMapData({ ...mapData, entities: newEntities });
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  // Update reward item in quest
  const updateQuestRewardItem = (questIdx, itemIdx, field, value) => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      const npc = newEntities[idx];
      const quests = [...(npc.quests || [])];
      const quest = { ...quests[questIdx] };
      const rewards = { ...(quest.rewards || {}) };
      const items = [...(rewards.items || [])];
      items[itemIdx] = { ...items[itemIdx], [field]: value };
      rewards.items = items;
      quest.rewards = rewards;
      quests[questIdx] = quest;
      newEntities[idx] = { ...npc, quests };
      setMapData({ ...mapData, entities: newEntities });
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  // Remove reward item from quest
  const removeQuestRewardItem = (questIdx, itemIdx) => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      const npc = newEntities[idx];
      const quests = [...(npc.quests || [])];
      const quest = { ...quests[questIdx] };
      const rewards = { ...(quest.rewards || {}) };
      const items = [...(rewards.items || [])];
      items.splice(itemIdx, 1);
      rewards.items = items;
      quest.rewards = rewards;
      quests[questIdx] = quest;
      newEntities[idx] = { ...npc, quests };
      setMapData({ ...mapData, entities: newEntities });
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  // Remove NPC quest
  const removeNpcQuest = (questIdx) => {
    if (!selectedNpcEntity) return;
    const newEntities = [...(mapData.entities || [])];
    const idx = newEntities.findIndex(e => e.x === selectedNpcEntity.x && e.y === selectedNpcEntity.y && e.type === 'npc');
    if (idx >= 0) {
      const npc = newEntities[idx];
      const quests = [...(npc.quests || [])];
      quests.splice(questIdx, 1);
      newEntities[idx] = { ...npc, quests };
      setMapData({ ...mapData, entities: newEntities });
      setSelectedNpcEntity({ ...newEntities[idx] });
    }
  };

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !mapData) return;
    const ctx = canvas.getContext('2d');

    const viewW = canvas.width;
    const viewH = canvas.height;
    const scaledTileSize = TILE_SIZE * zoom;

    ctx.clearRect(0, 0, viewW, viewH);
    ctx.imageSmoothingEnabled = false;

    // Draw tiles
    const startCol = Math.max(0, Math.floor(camera.x / scaledTileSize));
    const endCol = Math.min(mapData.width, Math.ceil((camera.x + viewW) / scaledTileSize) + 1);
    const startRow = Math.max(0, Math.floor(camera.y / scaledTileSize));
    const endRow = Math.min(mapData.height, Math.ceil((camera.y + viewH) / scaledTileSize) + 1);

    for (let row = startRow; row < endRow; row++) {
      for (let col = startCol; col < endCol; col++) {
        const tileId = mapData.tiles[row]?.[col] ?? 1;
        const tileDef = TILE_TYPES[tileId] || TILE_TYPES[1];
        const screenX = col * scaledTileSize - camera.x;
        const screenY = row * scaledTileSize - camera.y;

        // Draw tree with grass underneath
        if (tileId === 4) {
          const grassTile = TILE_TYPES[3];
          ctx.fillStyle = grassTile.color;
          ctx.fillRect(screenX, screenY, scaledTileSize, scaledTileSize);
        }

        // Try sprite, fall back to color
        if (tileDef.sprite) {
          const sprite = getSprite(tileDef.sprite);
          if (sprite) {
            ctx.drawImage(sprite, screenX, screenY, scaledTileSize, scaledTileSize);
          } else {
            ctx.fillStyle = tileDef.color;
            ctx.fillRect(screenX, screenY, scaledTileSize, scaledTileSize);
          }
        } else {
          ctx.fillStyle = tileDef.color;
          ctx.fillRect(screenX, screenY, scaledTileSize, scaledTileSize);
        }

        // Subtle grid lines
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.strokeRect(screenX, screenY, scaledTileSize, scaledTileSize);
      }
    }

    // Second pass: draw decorations on top
    for (let row = startRow; row < endRow; row++) {
      for (let col = startCol; col < endCol; col++) {
        const screenX = col * scaledTileSize - camera.x;
        const screenY = row * scaledTileSize - camera.y;

        // Check for decoration in the decorations layer
        const decorationTileId = mapData.decorations?.[row]?.[col];
        if (decorationTileId) {
          const decorationDef = TILE_TYPES[decorationTileId];
          if (decorationDef) {
            // Try sprite, fall back to color
            if (decorationDef.sprite) {
              const sprite = getSprite(decorationDef.sprite);
              if (sprite) {
                ctx.drawImage(sprite, screenX, screenY, scaledTileSize, scaledTileSize);
              } else {
                ctx.fillStyle = decorationDef.color;
                ctx.fillRect(screenX, screenY, scaledTileSize, scaledTileSize);
              }
            } else {
              ctx.fillStyle = decorationDef.color;
              ctx.fillRect(screenX, screenY, scaledTileSize, scaledTileSize);
            }
          }
        }
      }
    }

    // Draw player start (green E)
    const playerStart = getPlayerStart();
    const playerStartX = playerStart.x * scaledTileSize - camera.x;
    const playerStartY = playerStart.y * scaledTileSize - camera.y;
    ctx.fillStyle = 'rgba(78, 204, 163, 0.7)';
    ctx.fillRect(playerStartX + 4, playerStartY + 4, scaledTileSize - 8, scaledTileSize - 8);
    ctx.strokeStyle = '#4ecc99';
    ctx.lineWidth = 2;
    ctx.strokeRect(playerStartX + 4, playerStartY + 4, scaledTileSize - 8, scaledTileSize - 8);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('E', playerStartX + scaledTileSize / 2, playerStartY + scaledTileSize / 2 + 5);
    ctx.lineWidth = 1;

    // Draw exit triggers (red X)
    getTriggers().forEach(trigger => {
      if (!trigger.transition && !trigger.connectionId) return; // Only show exits
      const tx = trigger.x * scaledTileSize - camera.x;
      const ty = trigger.y * scaledTileSize - camera.y;
      ctx.fillStyle = 'rgba(233, 69, 96, 0.7)';
      ctx.fillRect(tx + 4, ty + 4, scaledTileSize - 8, scaledTileSize - 8);
      ctx.strokeStyle = '#e94560';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx + 4, ty + 4, scaledTileSize - 8, scaledTileSize - 8);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('X', tx + scaledTileSize / 2, ty + scaledTileSize / 2 + 5);
      ctx.lineWidth = 1;
    });

    // Draw enemies (purple E)
    getEnemies().forEach(enemy => {
      const ex = enemy.x * scaledTileSize - camera.x;
      const ey = enemy.y * scaledTileSize - camera.y;
      ctx.fillStyle = 'rgba(147, 51, 234, 0.7)';
      ctx.fillRect(ex + 4, ey + 4, scaledTileSize - 8, scaledTileSize - 8);
      ctx.strokeStyle = '#9333ea';
      ctx.lineWidth = 2;
      ctx.strokeRect(ex + 4, ey + 4, scaledTileSize - 8, scaledTileSize - 8);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('E', ex + scaledTileSize / 2, ey + scaledTileSize / 2 + 5);
      ctx.lineWidth = 1;
    });

    // Draw NPCs (teal N)
    getNpcs().forEach(npc => {
      const nx = npc.x * scaledTileSize - camera.x;
      const ny = npc.y * scaledTileSize - camera.y;
      ctx.fillStyle = 'rgba(78, 204, 163, 0.7)';
      ctx.fillRect(nx + 4, ny + 4, scaledTileSize - 8, scaledTileSize - 8);
      ctx.strokeStyle = '#4ecc99';
      ctx.lineWidth = 2;
      ctx.strokeRect(nx + 4, ny + 4, scaledTileSize - 8, scaledTileSize - 8);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('N', nx + scaledTileSize / 2, ny + scaledTileSize / 2 + 5);
      ctx.lineWidth = 1;

      // Draw first name above NPC
      const firstName = npc.name?.split(' ')[0] || 'NPC';
      ctx.fillStyle = '#4ecc99';
      ctx.font = '10px sans-serif';
      ctx.fillText(firstName, nx + scaledTileSize / 2, ny - 2);
      ctx.font = 'bold 14px sans-serif';
    });

    // Draw map connections overlay
    if (showConnections) {
      drawConnections(ctx, viewW, viewH);
    }

    // Draw map border
    ctx.strokeStyle = '#ff0000';
    ctx.lineWidth = 2;
    ctx.strokeRect(-camera.x, -camera.y, mapData.width * scaledTileSize, mapData.height * scaledTileSize);
    ctx.lineWidth = 1;
  }, [mapData, camera, getTriggers, getEnemies, getNpcs, getPlayerStart, showConnections, zoom]);

  // Handle mouse wheel for zoom
  const handleWheel = useCallback((e) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    setZoom(prev => Math.max(0.25, Math.min(3, prev + delta)));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [handleWheel]);

  // Draw visual connections between maps
  const drawConnections = useCallback((ctx, viewW, viewH) => {
    const currentExits = getTriggers().filter(t => t.connectionId || t.transition);
    const scaledTileSize = TILE_SIZE * zoom;

    // For each exit, draw a line to show where it goes
    currentExits.forEach(exit => {
      let targetMapId, connectionLabel;

      if (exit.connectionId && exit.targetMap) {
        // New connection ID system
        targetMapId = exit.targetMap;
        connectionLabel = `→ ${MAPS[targetMapId]?.name || targetMapId} [ID: ${exit.connectionId}]`;
      } else if (exit.transition) {
        // Old transition system
        targetMapId = exit.transition.map;
        connectionLabel = `→ ${MAPS[targetMapId]?.name || targetMapId}`;
      } else {
        return;
      }

      if (!targetMapId || !MAPS[targetMapId]) return;

      // Draw exit info text
      const tx = exit.x * scaledTileSize - camera.x + scaledTileSize / 2;
      const ty = exit.y * scaledTileSize - camera.y;
      ctx.fillStyle = 'rgba(233, 69, 96, 0.9)';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(connectionLabel, tx, ty - 8);
    });

    // Header for connections view
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(10, 10, 300, 24);
    ctx.strokeStyle = '#4ecc99';
    ctx.lineWidth = 1;
    ctx.strokeRect(10, 10, 300, 24);
    ctx.fillStyle = '#4ecc99';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Connections: ${currentExits.length} exits from ${mapData.name}`, 20, 27);
  }, [getTriggers, mapData, camera, zoom]);

  useEffect(() => {
    draw();
  }, [draw]);

  // Resize canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => {
      const parent = canvas.parentElement;
      if (parent) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
        draw();
      }
    });
    observer.observe(canvas.parentElement);
    return () => observer.disconnect();
  }, [draw]);

  // Handle canvas click
  const handleCanvasClick = useCallback((e) => {
    const canvas = canvasRef.current;
    if (!canvas || !mapData) return;

    const rect = canvas.getBoundingClientRect();
    const scaledTileSize = TILE_SIZE * zoom;
    const x = e.clientX - rect.left + camera.x;
    const y = e.clientY - rect.top + camera.y;

    const tileX = Math.floor(x / scaledTileSize);
    const tileY = Math.floor(y / scaledTileSize);

    if (tileX < 0 || tileX >= mapData.width || tileY < 0 || tileY >= mapData.height) {
      setClickMenu(null);
      return;
    }

    if (tool === TOOLS.TILES) {
      // Paint tile
      setIsDragging(true);
      setSelectedTilePos(null);

      const tileDef = TILE_TYPES[selectedTile];
      const isDecoration = tileDef?.isDecoration;

      if (isDecoration) {
        // For decorations, add to decorations layer
        const decorations = mapData.decorations || [];
        const newDecorations = [...decorations];
        while (newDecorations.length <= tileY) {
          newDecorations.push([]);
        }
        const newRow = [...newDecorations[tileY]];
        while (newRow.length <= tileX) {
          newRow.push(undefined);
        }
        newRow[tileX] = selectedTile;
        newDecorations[tileY] = newRow;
        setMapData({ ...mapData, decorations: newDecorations });
      } else {
        // For regular tiles, replace the tile
        const newTiles = [...mapData.tiles];
        const newRow = [...newTiles[tileY]];
        newRow[tileX] = selectedTile;
        newTiles[tileY] = newRow;
        setMapData({ ...mapData, tiles: newTiles });
      }
    } else if (tool === TOOLS.TRIGGERS) {
      // Select this tile for the inspector
      setSelectedTilePos({ x: tileX, y: tileY });
    } else if (tool === TOOLS.ENEMIES) {
      // Place enemy directly (like tiles)
      setSelectedTilePos(null);
      if (selectedEnemy) {
        addEnemy(tileX, tileY);
      }
    } else if (tool === TOOLS.NPCS) {
      setSelectedTilePos(null);
      // Check if clicking on existing NPC
      const existingNpc = getNpcs().find(npc => npc.x === tileX && npc.y === tileY);
      if (existingNpc) {
        // Select for editing
        setSelectedNpcEntity(existingNpc);
        setClickMenu({
          tileX,
          tileY,
          screenX: e.clientX - rect.left,
          screenY: e.clientY - rect.top,
        });
      } else if (selectedNpc) {
        // Place new NPC
        const npcTemplate = NPC_TEMPLATES.find(t => t.id === selectedNpc);
        if (npcTemplate) {
          addNpc(tileX, tileY, npcTemplate);
        }
      }
    }
  }, [mapData, selectedTile, camera, tool, zoom, setExitTrigger, removeTrigger, getNpcs, selectedNpc, setSelectedNpcEntity, clickMenu]);

  const handleMouseDown = (e) => {
    handleCanvasClick(e);
  };

  const handleMouseMove = (e) => {
    if (isDragging && tool === TOOLS.TILES) {
      const canvas = canvasRef.current;
      if (!canvas || !mapData) return;
      const rect = canvas.getBoundingClientRect();
      const scaledTileSize = TILE_SIZE * zoom;
      const x = e.clientX - rect.left + camera.x;
      const y = e.clientY - rect.top + camera.y;
      const tileX = Math.floor(x / scaledTileSize);
      const tileY = Math.floor(y / scaledTileSize);

      if (tileX >= 0 && tileX < mapData.width && tileY >= 0 && tileY < mapData.height) {
        const tileDef = TILE_TYPES[selectedTile];
        const isDecoration = tileDef?.isDecoration;

        if (isDecoration) {
          // For decorations, add to decorations layer
          const decorations = mapData.decorations || [];
          const newDecorations = [...decorations];
          while (newDecorations.length <= tileY) {
            newDecorations.push([]);
          }
          const newRow = [...newDecorations[tileY]];
          while (newRow.length <= tileX) {
            newRow.push(undefined);
          }
          newRow[tileX] = selectedTile;
          newDecorations[tileY] = newRow;
          setMapData({ ...mapData, decorations: newDecorations });
        } else {
          // For regular tiles, replace the tile
          const newTiles = [...mapData.tiles];
          const newRow = [...newTiles[tileY]];
          newRow[tileX] = selectedTile;
          newTiles[tileY] = newRow;
          setMapData({ ...mapData, tiles: newTiles });
        }
      }
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
    setClickMenu(null);
    // Don't close inspector on mouse leave - it handles its own closing
  };

  // Handle right-click for removal
  const handleContextMenu = useCallback((e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas || !mapData) return;

    const rect = canvas.getBoundingClientRect();
    const scaledTileSize = TILE_SIZE * zoom;
    const x = e.clientX - rect.left + camera.x;
    const y = e.clientY - rect.top + camera.y;
    const tileX = Math.floor(x / scaledTileSize);
    const tileY = Math.floor(y / scaledTileSize);

    if (tileX < 0 || tileX >= mapData.width || tileY < 0 || tileY >= mapData.height) return;

    if (tool === TOOLS.ENEMIES) {
      // Remove enemy at position
      removeEnemyAt(tileX, tileY);
    } else if (tool === TOOLS.NPCS) {
      // Remove NPC at position
      removeNpcAt(tileX, tileY);
    }
  }, [mapData, camera, tool, zoom]);

  // Confirm and create bidirectional exit
  const confirmExit = (targetMapId, targetX, targetY, returnX, returnY) => {
    // Create exit on current map
    const exitTrigger = {
      type: 'trigger',
      id: `exit_${selectedMapId}_to_${targetMapId}_${Date.now()}`,
      x: exitModal.sourceX,
      y: exitModal.sourceY,
      dialogue: `To ${MAPS[targetMapId].name}`,
      transition: {
        map: targetMapId,
        x: targetX,
        y: targetY,
      },
    };

    // Create return exit on target map
    const returnTrigger = {
      type: 'trigger',
      id: `exit_${targetMapId}_to_${selectedMapId}_${Date.now()}`,
      x: returnX,
      y: returnY,
      dialogue: `To ${mapData.name}`,
      transition: {
        map: selectedMapId,
        x: exitModal.sourceX,
        y: exitModal.sourceY,
      },
    };

    // Update current map
    const currentEntities = [...(mapData.entities || [])];
    const existingIndex = currentEntities.findIndex(e => e.x === exitModal.sourceX && e.y === exitModal.sourceY && e.transition);
    if (existingIndex >= 0) {
      currentEntities.splice(existingIndex, 1);
    }
    currentEntities.push(exitTrigger);
    setMapData({ ...mapData, entities: currentEntities });

    // Update target map with return exit
    const targetMap = MAPS[targetMapId];
    const targetEntities = [...(targetMap.entities || [])];
    const returnExistingIndex = targetEntities.findIndex(e => e.x === returnX && e.y === returnY && e.transition);
    if (returnExistingIndex >= 0) {
      targetEntities.splice(returnExistingIndex, 1);
    }
    targetEntities.push(returnTrigger);
    MAPS[targetMapId] = { ...targetMap, entities: targetEntities };

    setExitModal(null);
    alert(`Created bidirectional connection:\n${mapData.name} (${exitModal.sourceX},${exitModal.sourceY}) ↔ ${MAPS[targetMapId].name} (${returnX},${returnY})`);
  };

  // Camera controls
  const handleKeyDown = (e) => {
    // Don't move camera if typing in an input
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
      return;
    }

    const step = TILE_SIZE * 4;
    const scaledTileSize = TILE_SIZE * zoom;
    switch(e.key) {
      case 'ArrowUp':
      case 'w':
        setCamera(c => ({ ...c, y: Math.max(-mapData.height * scaledTileSize + 400, c.y - step) }));
        e.preventDefault();
        break;
      case 'ArrowDown':
      case 's':
        setCamera(c => ({ ...c, y: c.y + step }));
        e.preventDefault();
        break;
      case 'ArrowLeft':
      case 'a':
        setCamera(c => ({ ...c, x: Math.max(-mapData.width * scaledTileSize + 400, c.x - step) }));
        e.preventDefault();
        break;
      case 'ArrowRight':
      case 'd':
        setCamera(c => ({ ...c, x: c.x + step }));
        e.preventDefault();
        break;
    }
  };

  // Save map
  const handleSave = () => {
    const json = JSON.stringify(mapData, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${mapData.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Load map from file
  const handleLoad = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const loaded = JSON.parse(event.target.result);
        if (loaded.id && loaded.tiles && Array.isArray(loaded.tiles)) {
          setMapData(loaded);
          setSelectedMapId(loaded.id);
        } else {
          alert('Invalid map file format');
        }
      } catch (err) {
        alert('Error loading map file');
      }
    };
    reader.readAsText(file);
  };

  // Handle Escape key to close modals
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setClickMenu(null);
        setExitModal(null);
        setSelectedTilePos(null);
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, []);

  const resizeMap = () => {
    const newWidth = parseInt(mapWidth);
    const newHeight = parseInt(mapHeight);

    // Validate
    if (isNaN(newWidth) || newWidth < 5 || newWidth > 100) {
      alert('Width must be between 5 and 100');
      return;
    }
    if (isNaN(newHeight) || newHeight < 5 || newHeight > 100) {
      alert('Height must be between 5 and 100');
      return;
    }

    // Check for content that would be cut off
    const entitiesToLose = mapData.entities.filter(e =>
      e.x >= newWidth || e.y >= newHeight
    );

    // Only check playerStart if it exists
    const hasPlayerStart = mapData.playerStart && mapData.id === 'dungeon';
    const playerStartLose = hasPlayerStart && (mapData.playerStart.x >= newWidth || mapData.playerStart.y >= newHeight);

    if ((entitiesToLose.length > 0 || playerStartLose) && (newWidth < mapData.width || newHeight < mapData.height)) {
      if (!confirm(`Resize will remove ${entitiesToLose.length} entities${playerStartLose ? ' and player start' : ''}. Continue?`)) {
        return;
      }
    }

    // Create new tiles array
    const newTiles = [];
    for (let y = 0; y < newHeight; y++) {
      const row = [];
      for (let x = 0; x < newWidth; x++) {
        if (y < mapData.height && x < mapData.width) {
          row.push(mapData.tiles[y][x]);
        } else {
          row.push(0); // Fill new space with floor
        }
      }
      newTiles.push(row);
    }

    // Create new decorations array
    const newDecorations = [];
    for (let y = 0; y < newHeight; y++) {
      const row = [];
      for (let x = 0; x < newWidth; x++) {
        if (y < (mapData.decorations?.length || 0) && x < (mapData.decorations?.[y]?.length || 0)) {
          row.push(mapData.decorations[y][x]);
        } else {
          row.push(undefined);
        }
      }
      newDecorations.push(row);
    }

    // Adjust player start if needed (only for Dungeon)
    let newPlayerStart = mapData.playerStart;
    if (hasPlayerStart && newPlayerStart) {
      newPlayerStart = { ...newPlayerStart };
      if (newPlayerStart.x >= newWidth) newPlayerStart.x = newWidth - 1;
      if (newPlayerStart.y >= newHeight) newPlayerStart.y = newHeight - 1;
    }

    // Filter entities
    const newEntities = mapData.entities.filter(e =>
      e.x < newWidth && e.y < newHeight
    );

    // Update map data
    const newMapData = {
      ...mapData,
      width: newWidth,
      height: newHeight,
      tiles: newTiles,
      decorations: newDecorations,
      entities: newEntities,
    };

    // Only include playerStart for Dungeon
    if (hasPlayerStart && newPlayerStart) {
      newMapData.playerStart = newPlayerStart;
    }

    setMapData(newMapData);

    // Update the MAPS entry
    MAPS[selectedMapId] = newMapData;

    // Reset camera
    setCamera({ x: 0, y: 0 });
  };

  return (
    <div className="editor-container" onKeyDown={handleKeyDown} tabIndex={0} style={{ outline: 'none' }}>
      {/* Header */}
      <div className="editor-header">
        <h1>Map Editor</h1>

        {/* Map Selection */}
        <div className="editor-controls">
          <label>
            Map:
            <select value={selectedMapId} onChange={(e) => setSelectedMapId(e.target.value)}>
              <option value="dungeon">Dungeon</option>
              <option value="forest">Forest</option>
              <option value="arddiff">Arddiff</option>
              <option value="dark_forest">Dark Forest</option>
              <option value="dungeon_floor1">Dungeon Floor 1</option>
              <option value="dungeon_floor2">Dungeon Floor 2</option>
              <option value="dungeon_floor3">Dungeon Floor 3</option>
              <option value="dungeon_floor4">Dungeon Floor 4</option>
              <option value="dungeon_floor5">Dungeon Floor 5</option>
            </select>
          </label>

          <label>
            Size:
            <input
              type="number"
              value={mapWidth}
              onChange={(e) => setMapWidth(parseInt(e.target.value) || 0)}
              min="5"
              max="100"
              className="size-input"
            />
            ×
            <input
              type="number"
              value={mapHeight}
              onChange={(e) => setMapHeight(parseInt(e.target.value) || 0)}
              min="5"
              max="100"
              className="size-input"
            />
            <button onClick={resizeMap} className="btn-small">Resize</button>
          </label>

          <span className="editor-info">
            {mapData.width}x{mapData.height} tiles
          </span>

          {/* Tool Selector */}
          <div className="tool-selector">
            <button
              className={`tool-btn ${tool === TOOLS.TILES ? 'active' : ''}`}
              onClick={() => setTool(TOOLS.TILES)}
            >
              🎨 Tiles
            </button>
            <button
              className={`tool-btn ${tool === TOOLS.TRIGGERS ? 'active' : ''}`}
              onClick={() => setTool(TOOLS.TRIGGERS)}
            >
                Triggers
            </button>
            <button
              className={`tool-btn ${tool === TOOLS.ENEMIES ? 'active' : ''}`}
              onClick={() => setTool(TOOLS.ENEMIES)}
            >
                👾 Enemies
            </button>
            <button
              className={`tool-btn ${tool === TOOLS.NPCS ? 'active' : ''}`}
              onClick={() => setTool(TOOLS.NPCS)}
            >
                👤 NPCs
            </button>
          </div>

          {/* Toggle Connections */}
          <button
            className={`btn-editor ${showConnections ? 'active' : ''}`}
            onClick={() => setShowConnections(!showConnections)}
          >
            🔗 Connections
          </button>

          {/* Save/Load */}
          <button onClick={handleSave} className="btn-editor">💾 Save</button>
          <label className="btn-editor">
            📁 Load
            <input type="file" accept=".json" onChange={handleLoad} style={{ display: 'none' }} />
          </label>

          <a href="#/" className="btn-editor">← Back to Game</a>
        </div>
      </div>

      {/* Main Area */}
      <div className="editor-main">
        {/* Tile Palette - only show in tile mode */}
        {tool === TOOLS.TILES && (
          <div className="tile-palette">
            <h3>Tiles</h3>
            <div className="palette-categories">
              {Object.entries(TILE_CATEGORIES).map(([catId, category]) => (
                <div key={catId} className="tile-category">
                  <div
                    className="category-header"
                    onClick={() => toggleCategory(catId)}
                  >
                    <span className="category-name">{category.name}</span>
                    <span className="category-arrow">
                      {expandedCategories[catId] ? '▼' : '▶'}
                    </span>
                  </div>
                  {expandedCategories[catId] && (
                    <div className="category-tiles">
                      {category.tiles.map(tileId => {
                        const tile = TILE_TYPES[tileId];
                        if (!tile) return null;
                        return (
                          <div
                            key={tileId}
                            className={`palette-tile ${selectedTile === tileId ? 'selected' : ''}`}
                            onClick={() => setSelectedTile(tileId)}
                            title={tile.name}
                          >
                            <div
                              className="palette-tile-preview"
                              style={{ backgroundColor: tile.color }}
                            >
                              {tile.sprite && (
                                <img src={tile.sprite} alt={tile.name} />
                              )}
                            </div>
                            <span className="palette-tile-label">{tile.name}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Trigger Mode Info */}
        {tool === TOOLS.TRIGGERS && (
          <div className="trigger-palette">
            <h3>Trigger Tools</h3>
            <div className="trigger-info">
              <p><strong>Click</strong> on any tile to:</p>
              <ul>
                <li>Add <span className="exit-badge">Exit Point</span> (X) - transition to another map</li>
                <li>Remove existing trigger</li>
              </ul>
              <p className="trigger-note">
                ℹ️ Exits automatically create return paths. The green E shows the map's player spawn point.
              </p>
            </div>
          </div>
        )}

        {/* Enemy Mode Palette */}
        {tool === TOOLS.ENEMIES && (
          <div className="enemy-palette">
            <h3>Enemies</h3>
            <div className="enemy-list">
              {ENEMIES.map(enemy => {
                return (
                  <div
                    key={enemy.id}
                    className={`enemy-option ${selectedEnemy === enemy.id ? 'selected' : ''}`}
                    onClick={() => setSelectedEnemy(enemy.id)}
                  >
                    <div className="enemy-info-col">
                      <div className="enemy-name">{enemy.name}</div>
                      <div className="enemy-stats">
                        HP: {enemy.hp} | STR: {enemy.stats?.strength || '-'} |
                        AGI: {enemy.stats?.agility || '-'}
                      </div>
                    </div>
                    <div className="enemy-preview">
                      {enemy.id && (
                        <img src={`/sprites/enemy/${enemy.id}.png`} alt={enemy.name} />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* NPC Mode Palette */}
        {tool === TOOLS.NPCS && !selectedNpcEntity && (
          <div className="npc-palette">
            <h3>NPCs</h3>
            <div className="npc-list">
              {NPC_TEMPLATES.map(npc => {
                return (
                  <div
                    key={npc.id}
                    className={`npc-option ${selectedNpc === npc.id ? 'selected' : ''}`}
                    onClick={() => setSelectedNpc(npc.id)}
                  >
                    <div className="npc-info-col">
                      <div className="npc-name">{npc.name}</div>
                    </div>
                    <div className="npc-preview">
                      {npc.id && (
                        <img src={`/sprites/npc/${npc.id}.png`} alt={npc.name} />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* NPC Inspector - shown when clicking on existing NPC */}
        {tool === TOOLS.NPCS && selectedNpcEntity && (
          <div className="npc-inspector" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            <div className="inspector-header">
              <h3>Edit NPC</h3>
              <button className="inspector-close" onClick={() => setSelectedNpcEntity(null)}>✕</button>
            </div>

            {/* Basic Info */}
            <div className="inspector-section">
              <label>
                NPC ID:
                <input
                  key={`npc-id-${selectedNpcEntity?.x}-${selectedNpcEntity?.y}`}
                  type="text"
                  defaultValue={selectedNpcEntity.id || ''}
                  onBlur={(e) => updateNpcField('id', e.target.value)}
                  className="inspector-input"
                />
              </label>
              <label>
                Name:
                <input
                  key={`npc-name-${selectedNpcEntity?.x}-${selectedNpcEntity?.y}`}
                  type="text"
                  defaultValue={selectedNpcEntity.name || ''}
                  onBlur={(e) => updateNpcField('name', e.target.value)}
                  className="inspector-input"
                />
              </label>
              <label>
                Shop ID:
                <input
                  key={`npc-shop-${selectedNpcEntity?.x}-${selectedNpcEntity?.y}`}
                  type="text"
                  defaultValue={selectedNpcEntity.shopId || ''}
                  onBlur={(e) => updateNpcField('shopId', e.target.value)}
                  placeholder="e.g., weapon_shop"
                  className="inspector-input"
                />
              </label>
            </div>

            {/* Dialogue */}
            <div className="inspector-section">
              <label>
                Dialogue:
                <textarea
                  key={`npc-dialogue-${selectedNpcEntity?.x}-${selectedNpcEntity?.y}`}
                  defaultValue={selectedNpcEntity.dialogue || ''}
                  onBlur={(e) => updateNpcField('dialogue', e.target.value)}
                  className="inspector-textarea"
                  rows={4}
                  placeholder="Main dialogue text..."
                />
              </label>
            </div>

            {/* Choices */}
            <div className="inspector-section">
              <div className="inspector-section-header">
                <h4>Dialogue Choices</h4>
                <button className="btn-small" onClick={addNpcChoice}>+ Add Choice</button>
              </div>
              {(selectedNpcEntity.choices || []).map((choice, idx) => (
                <div key={idx} className="choice-editor">
                  <label>
                    Choice Text:
                    <input
                      type="text"
                      defaultValue={choice.text || ''}
                      onBlur={(e) => updateNpcChoice(idx, 'text', e.target.value)}
                      className="inspector-input"
                      placeholder="e.g., Trade with me"
                    />
                  </label>
                  <label>
                    Required Item:
                    <input
                      type="text"
                      defaultValue={choice.requireItem || ''}
                      onBlur={(e) => updateNpcChoice(idx, 'requireItem', e.target.value)}
                      className="inspector-input"
                      placeholder="e.g., blue_gem"
                    />
                  </label>
                  <label>
                    Required Gold:
                    <input
                      type="number"
                      defaultValue={choice.requireGold || 0}
                      onBlur={(e) => updateNpcChoice(idx, 'requireGold', parseInt(e.target.value) || 0)}
                      className="inspector-input"
                    />
                  </label>
                  <label>
                    Consume Item?
                    <input
                      type="checkbox"
                      defaultChecked={choice.consumeItem || false}
                      onChange={(e) => updateNpcChoice(idx, 'consumeItem', e.target.checked)}
                    />
                  </label>
                  <label>
                    Open Shop (effects.openShop):
                    <input
                      type="text"
                      defaultValue={choice.effects?.openShop || ''}
                      onBlur={(e) => updateNpcChoiceEffect(idx, 'openShop', e.target.value)}
                      className="inspector-input"
                      placeholder="e.g., weapon_shop"
                    />
                  </label>
                  <label>
                    Result Dialogue:
                    <textarea
                      defaultValue={choice.dialogue || ''}
                      onBlur={(e) => updateNpcChoice(idx, 'dialogue', e.target.value)}
                      className="inspector-textarea"
                      rows={2}
                      placeholder="Response when this choice is selected..."
                    />
                  </label>
                  <button className="btn-small btn-danger" onClick={() => removeNpcChoice(idx)}>Remove Choice</button>
                </div>
              ))}
            </div>

            {/* Quests */}
            <div className="inspector-section">
              <div className="inspector-section-header">
                <h4>Quests</h4>
                <button className="btn-small" onClick={addNpcQuest}>+ Add Quest</button>
              </div>
              {(selectedNpcEntity.quests || []).map((quest, qIdx) => (
                <div key={qIdx} className="quest-editor">
                  <div className="quest-header">
                    <span className="quest-number">Quest {qIdx + 1}</span>
                    <button className="btn-small btn-danger" onClick={() => removeNpcQuest(qIdx)}>Remove</button>
                  </div>
                  <label>
                    Title:
                    <input
                      type="text"
                      defaultValue={quest.title || ''}
                      onBlur={(e) => updateNpcQuest(qIdx, 'title', e.target.value)}
                      className="inspector-input"
                      placeholder="e.g., Goblin Problem"
                    />
                  </label>
                  <label>
                    Description:
                    <textarea
                      defaultValue={quest.description || ''}
                      onBlur={(e) => updateNpcQuest(qIdx, 'description', e.target.value)}
                      className="inspector-textarea"
                      rows={3}
                      placeholder="Quest description..."
                    />
                  </label>

                  {/* Requirements */}
                  <div className="quest-subsection">
                    <div className="quest-subsection-header">
                      <span>Requirements</span>
                      <button className="btn-small btn-tiny" onClick={() => addQuestRequirement(qIdx)}>+ Add</button>
                    </div>
                    {(quest.requirements || []).map((req, rIdx) => (
                      <div key={rIdx} className="requirement-row">
                        <select
                          defaultValue={req.type || 'item'}
                          onChange={(e) => updateNpcQuestRequirement(qIdx, rIdx, 'type', e.target.value)}
                          className="inspector-select"
                        >
                          <option value="item">Item</option>
                          <option value="kill">Kill Enemy</option>
                          <option value="gold">Gold</option>
                        </select>
                        {req.type === 'kill' ? (
                          <>
                            <input
                              type="text"
                              defaultValue={req.enemyId || ''}
                              onBlur={(e) => updateNpcQuestRequirement(qIdx, rIdx, 'enemyId', e.target.value)}
                              className="inspector-input"
                              placeholder="Enemy ID (e.g., goblin)"
                            />
                            <span>×</span>
                            <input
                              type="number"
                              defaultValue={req.count || 1}
                              onBlur={(e) => updateNpcQuestRequirement(qIdx, rIdx, 'count', parseInt(e.target.value) || 1)}
                              className="inspector-input tiny"
                              min="1"
                            />
                          </>
                        ) : req.type === 'gold' ? (
                          <>
                            <input
                              type="number"
                              defaultValue={req.amount || 0}
                              onBlur={(e) => updateNpcQuestRequirement(qIdx, rIdx, 'amount', parseInt(e.target.value) || 0)}
                              className="inspector-input"
                              placeholder="Amount"
                            />
                          </>
                        ) : (
                          <>
                            <input
                              type="text"
                              defaultValue={req.id || ''}
                              onBlur={(e) => updateNpcQuestRequirement(qIdx, rIdx, 'id', e.target.value)}
                              className="inspector-input"
                              placeholder="Item ID (e.g., goblin_ear)"
                            />
                            <span>×</span>
                            <input
                              type="number"
                              defaultValue={req.count || 1}
                              onBlur={(e) => updateNpcQuestRequirement(qIdx, rIdx, 'count', parseInt(e.target.value) || 1)}
                              className="inspector-input tiny"
                              min="1"
                            />
                          </>
                        )}
                        <button className="btn-small btn-danger btn-tiny" onClick={() => removeQuestRequirement(qIdx, rIdx)}>×</button>
                      </div>
                    ))}
                  </div>

                  {/* Rewards */}
                  <div className="quest-subsection">
                    <div className="quest-subsection-header">
                      <span>Rewards</span>
                    </div>
                    <label className="inspector-checkbox">
                      <input
                        type="checkbox"
                        defaultChecked={quest.mustReturn !== false}
                        onChange={(e) => updateNpcQuest(qIdx, 'mustReturn', e.target.checked)}
                      />
                      Player must return to complete
                    </label>
                    <label>
                      Gold:
                      <input
                        type="number"
                        defaultValue={quest.rewards?.gold || 0}
                        onBlur={(e) => updateNpcQuestReward(qIdx, 'gold', parseInt(e.target.value) || 0)}
                        className="inspector-input"
                      />
                    </label>
                    <label>
                      XP:
                      <input
                        type="number"
                        defaultValue={quest.rewards?.xp || 0}
                        onBlur={(e) => updateNpcQuestReward(qIdx, 'xp', parseInt(e.target.value) || 0)}
                        className="inspector-input"
                      />
                    </label>
                    <div className="quest-rewards-items">
                      <div className="quest-subsection-header">
                        <span>Items</span>
                        <button className="btn-small btn-tiny" onClick={() => addQuestRewardItem(qIdx)}>+ Add Item</button>
                      </div>
                      {(quest.rewards?.items || []).map((item, iIdx) => (
                        <div key={iIdx} className="reward-item-row">
                          <input
                            type="text"
                            defaultValue={item.itemId || ''}
                            onBlur={(e) => updateQuestRewardItem(qIdx, iIdx, 'itemId', e.target.value)}
                            className="inspector-input"
                            placeholder="Item ID"
                          />
                          <span>×</span>
                          <input
                            type="number"
                            defaultValue={item.quantity || 1}
                            onBlur={(e) => updateQuestRewardItem(qIdx, iIdx, 'quantity', parseInt(e.target.value) || 1)}
                            className="inspector-input tiny"
                            min="1"
                          />
                          <button className="btn-small btn-danger btn-tiny" onClick={() => removeQuestRewardItem(qIdx, iIdx)}>×</button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Position */}
            <div className="inspector-section">
              <div className="inspector-section-header">
                <h4>Position</h4>
              </div>
              <label>
                X: {selectedNpcEntity.x}
              </label>
              <label>
                Y: {selectedNpcEntity.y}
              </label>
            </div>

            {/* Actions */}
            <div className="inspector-actions">
              <button className="btn-small btn-danger" onClick={() => { removeNpcAt(selectedNpcEntity.x, selectedNpcEntity.y); setSelectedNpcEntity(null); }}>
                🗑️ Delete NPC
              </button>
            </div>
          </div>
        )}

        {/* Tile Inspector for Trigger Tool */}
        {tool === TOOLS.TRIGGERS && selectedTilePos && (
          <div className="npc-inspector" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
            <div className="inspector-header">
              <h3>Tile Inspector</h3>
              <button className="inspector-close" onClick={() => setSelectedTilePos(null)}>✕</button>
            </div>
            <div className="inspector-section">
              <p>Position: ({selectedTilePos.x}, {selectedTilePos.y})</p>
            </div>

            {/* Triggers at this position */}
            <div className="inspector-section">
              <div className="inspector-section-header">
                <h4>Triggers Here</h4>
              </div>
              {getTriggers().filter(t => t.x === selectedTilePos.x && t.y === selectedTilePos.y).map(trigger => (
                <div key={trigger.id} className="trigger-item">
                  <div className="trigger-info">
                    {trigger.connectionId ? (
                      <span>Exit ID: <strong>"{trigger.connectionId}"</strong> → {MAPS[trigger.targetMap]?.name || trigger.targetMap}</span>
                    ) : trigger.transition ? (
                      <span>Exit to {MAPS[trigger.transition.map]?.name || trigger.transition.map}</span>
                    ) : (
                      <span>Custom Trigger</span>
                    )}
                  </div>
                  <button className="btn-small btn-danger btn-tiny" onClick={() => removeTriggerAt(selectedTilePos.x, selectedTilePos.y)}>
                    🗑️
                  </button>
                </div>
              ))}
              {getTriggers().filter(t => t.x === selectedTilePos.x && t.y === selectedTilePos.y).length === 0 && (
                <p className="inspector-empty">No triggers here</p>
              )}
            </div>

            {/* Add new trigger */}
            <div className="inspector-section">
              <div className="inspector-section-header">
                <h4>Add Trigger</h4>
              </div>
              <button className="btn-small" onClick={() => setExitModal({ sourceMap: selectedMapId, sourceX: selectedTilePos.x, sourceY: selectedTilePos.y })}>
                + Add Exit Point
              </button>
            </div>
          </div>
        )}

        {/* Canvas */}
        <div className="editor-canvas-wrapper">
          <canvas
            ref={canvasRef}
            className="editor-canvas"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
            onContextMenu={handleContextMenu}
          />
          <div className="editor-help">
            {tool === TOOLS.TILES
              ? 'Click/drag to paint tiles - WASD/Arrows to pan'
              : tool === TOOLS.TRIGGERS
              ? 'Click to place/remove triggers - WASD/Arrows to pan'
              : tool === TOOLS.ENEMIES
              ? 'Click to place enemies - Right-click to remove - WASD/Arrows to pan'
              : 'Click to place NPCs - Click existing NPC to edit - Right-click to remove - WASD/Arrows to pan'}
          </div>

          {/* Click Menu for NPCs */}
          {clickMenu && tool === TOOLS.NPCS && (
            <div
              className="click-menu"
              style={{ left: clickMenu.screenX, top: clickMenu.screenY }}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="click-menu-item" onClick={() => { setClickMenu(null); setSelectedNpcEntity(getNpcs().find(n => n.x === clickMenu.tileX && n.y === clickMenu.tileY)); }}>
                <span className="menu-icon npc-menu-icon">✏️</span>
                Edit NPC
              </div>
              <div className="click-menu-divider"></div>
              <div className="click-menu-item click-menu-danger" onClick={() => { removeNpcAt(clickMenu.tileX, clickMenu.tileY); setClickMenu(null); }}>
                🗑️ Remove NPC
              </div>
              <div className="click-menu-item" onClick={() => setClickMenu(null)}>
                ✖️ Cancel
              </div>
            </div>
          )}

          {/* Exit Connection Modal */}
          {exitModal && (
            <div className="modal-overlay" onClick={() => setExitModal(null)}>
              <div className="exit-modal" onClick={(e) => e.stopPropagation()}>
                <div className="exit-modal-header">
                  <h2>Create Exit</h2>
                  <button className="modal-close" onClick={() => setExitModal(null)}>✕</button>
                </div>

                <div className="exit-modal-body">
                  <p className="exit-modal-info">
                    Create an exit from <strong>{mapData.name}</strong> ({exitModal.sourceX}, {exitModal.sourceY})
                  </p>

                  <div className="exit-modal-section">
                    <label>
                      Target Map:
                      <select value={exitModal.targetMap || ''} onChange={(e) => setExitModal({ ...exitModal, targetMap: e.target.value })}>
                        <option value="">Select map...</option>
                        {Object.entries(MAPS).filter(([id]) => id !== selectedMapId).map(([id, m]) => (
                          <option key={id} value={id}>{m.name} ({id})</option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {exitModal.targetMap && (
                    <div className="exit-modal-section">
                      <label>
                        Connection ID:
                        <input
                          type="text"
                          value={exitModal.connectionId || ''}
                          onChange={(e) => setExitModal({ ...exitModal, connectionId: e.target.value })}
                          className="inspector-input"
                          placeholder="e.g., 1, entrance, forest_exit"
                        />
                      </label>
                      <p className="exit-modal-info" style={{ fontSize: '12px', marginTop: '8px' }}>
                        ℹ️ Exits with the same ID connect to each other. Create another exit with the same ID on the target map to complete the connection.
                      </p>

                      {/* Show existing exits with this ID on target map */}
                      {exitModal.connectionId && (
                        <div style={{ marginTop: '12px' }}>
                          <p style={{ fontSize: '13px', marginBottom: '8px' }}>
                            {MAPS[exitModal.targetMap].entities?.filter(e => e.connectionId === exitModal.connectionId).length > 0
                              ? `✓ ${MAPS[exitModal.targetMap].entities?.filter(e => e.connectionId === exitModal.connectionId).length} exit(s) with ID "${exitModal.connectionId}" on target map`
                              : `No exits with ID "${exitModal.connectionId}" on target map yet`}
                          </p>
                          {MAPS[exitModal.targetMap].entities?.filter(e => e.connectionId === exitModal.connectionId).map((e, idx) => (
                            <div key={idx} style={{ fontSize: '12px', color: '#4ecc99' }}>
                              → At position ({e.x}, {e.y})
                            </div>
                          ))}
                        </div>
                      )}

                      <button
                        className="btn-confirm"
                        onClick={() => {
                          if (!exitModal.targetMap || !exitModal.connectionId) return;
                          const exitTrigger = {
                            type: 'trigger',
                            id: `exit_${selectedMapId}_${exitModal.connectionId}_${Date.now()}`,
                            x: exitModal.sourceX,
                            y: exitModal.sourceY,
                            dialogue: `To ${MAPS[exitModal.targetMap].name}`,
                            connectionId: exitModal.connectionId,
                            targetMap: exitModal.targetMap,
                          };
                          const currentEntities = [...(mapData.entities || [])];
                          const existingIndex = currentEntities.findIndex(e => e.x === exitModal.sourceX && e.y === exitModal.sourceY && e.connectionId);
                          if (existingIndex >= 0) {
                            currentEntities.splice(existingIndex, 1);
                          }
                          currentEntities.push(exitTrigger);
                          setMapData({ ...mapData, entities: currentEntities });
                          setExitModal(null);
                        }}
                        disabled={!exitModal.connectionId}
                      >
                        ✓ Create Exit
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
