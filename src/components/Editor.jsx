import { useState, useRef, useEffect, useCallback } from 'react';
import { TILE_SIZE, TILE_TYPES } from '../data/tileTypes';
import dungeonMap from '../data/maps/dungeon.json';
import forestMap from '../data/maps/forest.json';
import arddiffMap from '../data/maps/arddiff.json';
import darkForestMap from '../data/maps/dark_forest.json';
import enemiesData from '../data/enemies.json';

const MAPS = {
  dungeon: dungeonMap,
  forest: forestMap,
  arddiff: arddiffMap,
  dark_forest: darkForestMap,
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
  const [showConnections, setShowConnections] = useState(false);
  const [exitModal, setExitModal] = useState(null); // For creating bidirectional exits
  const [expandedCategories, setExpandedCategories] = useState({});

  // Load map when selection changes
  useEffect(() => {
    const map = MAPS[selectedMapId];
    setMapData(JSON.parse(JSON.stringify(map))); // Deep copy to avoid mutations
    setCamera({ x: 0, y: 0 });
    setClickMenu(null);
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
    return getTriggers().find(t => t.x === x && t.y === y && t.transition);
  }, [getTriggers]);

  // Tile categories
  const DECORATION_TILES = [23]; // Goblin tents - render on top of other tiles

  const TILE_CATEGORIES = {
    decorations: {
      name: '🌿 Decorations',
      tiles: [23], // goblin_tent - rendered on top of other tiles
    },
    ground: {
      name: 'Ground & Floor',
      tiles: [0, 3, 7], // floor, grass, stone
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
      tiles: [30, 31, 32], // straw_roof, straw_roof_left, straw_roof_right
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

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !mapData) return;
    const ctx = canvas.getContext('2d');

    const viewW = canvas.width;
    const viewH = canvas.height;

    ctx.clearRect(0, 0, viewW, viewH);
    ctx.imageSmoothingEnabled = false;

    // Draw tiles
    const startCol = Math.max(0, Math.floor(camera.x / TILE_SIZE));
    const endCol = Math.min(mapData.width, Math.ceil((camera.x + viewW) / TILE_SIZE) + 1);
    const startRow = Math.max(0, Math.floor(camera.y / TILE_SIZE));
    const endRow = Math.min(mapData.height, Math.ceil((camera.y + viewH) / TILE_SIZE) + 1);

    for (let row = startRow; row < endRow; row++) {
      for (let col = startCol; col < endCol; col++) {
        const tileId = mapData.tiles[row]?.[col] ?? 1;
        const tileDef = TILE_TYPES[tileId] || TILE_TYPES[1];
        const screenX = col * TILE_SIZE - camera.x;
        const screenY = row * TILE_SIZE - camera.y;

        // Draw tree with grass underneath
        if (tileId === 4) {
          const grassTile = TILE_TYPES[3];
          ctx.fillStyle = grassTile.color;
          ctx.fillRect(screenX, screenY, TILE_SIZE, TILE_SIZE);
        }

        // Try sprite, fall back to color
        if (tileDef.sprite) {
          const img = new Image();
          img.src = tileDef.sprite;
          if (img.complete) {
            ctx.drawImage(img, screenX, screenY, TILE_SIZE, TILE_SIZE);
          } else {
            ctx.fillStyle = tileDef.color;
            ctx.fillRect(screenX, screenY, TILE_SIZE, TILE_SIZE);
          }
        } else {
          ctx.fillStyle = tileDef.color;
          ctx.fillRect(screenX, screenY, TILE_SIZE, TILE_SIZE);
        }

        // Subtle grid lines
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.strokeRect(screenX, screenY, TILE_SIZE, TILE_SIZE);
      }
    }

    // Draw player start (green E)
    const playerStart = getPlayerStart();
    const playerStartX = playerStart.x * TILE_SIZE - camera.x;
    const playerStartY = playerStart.y * TILE_SIZE - camera.y;
    ctx.fillStyle = 'rgba(78, 204, 163, 0.7)';
    ctx.fillRect(playerStartX + 4, playerStartY + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    ctx.strokeStyle = '#4ecc99';
    ctx.lineWidth = 2;
    ctx.strokeRect(playerStartX + 4, playerStartY + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('E', playerStartX + TILE_SIZE / 2, playerStartY + TILE_SIZE / 2 + 5);
    ctx.lineWidth = 1;

    // Draw exit triggers (red X)
    getTriggers().forEach(trigger => {
      if (!trigger.transition) return; // Only show exits
      const tx = trigger.x * TILE_SIZE - camera.x;
      const ty = trigger.y * TILE_SIZE - camera.y;
      ctx.fillStyle = 'rgba(233, 69, 96, 0.7)';
      ctx.fillRect(tx + 4, ty + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      ctx.strokeStyle = '#e94560';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx + 4, ty + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('X', tx + TILE_SIZE / 2, ty + TILE_SIZE / 2 + 5);
      ctx.lineWidth = 1;
    });

    // Draw enemies (purple E)
    getEnemies().forEach(enemy => {
      const ex = enemy.x * TILE_SIZE - camera.x;
      const ey = enemy.y * TILE_SIZE - camera.y;
      ctx.fillStyle = 'rgba(147, 51, 234, 0.7)';
      ctx.fillRect(ex + 4, ey + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      ctx.strokeStyle = '#9333ea';
      ctx.lineWidth = 2;
      ctx.strokeRect(ex + 4, ey + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('E', ex + TILE_SIZE / 2, ey + TILE_SIZE / 2 + 5);
      ctx.lineWidth = 1;
    });

    // Draw NPCs (teal N)
    getNpcs().forEach(npc => {
      const nx = npc.x * TILE_SIZE - camera.x;
      const ny = npc.y * TILE_SIZE - camera.y;
      ctx.fillStyle = 'rgba(78, 204, 163, 0.7)';
      ctx.fillRect(nx + 4, ny + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      ctx.strokeStyle = '#4ecc99';
      ctx.lineWidth = 2;
      ctx.strokeRect(nx + 4, ny + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('N', nx + TILE_SIZE / 2, ny + TILE_SIZE / 2 + 5);
      ctx.lineWidth = 1;

      // Draw first name above NPC
      const firstName = npc.name?.split(' ')[0] || 'NPC';
      ctx.fillStyle = '#4ecc99';
      ctx.font = '10px sans-serif';
      ctx.fillText(firstName, nx + TILE_SIZE / 2, ny - 2);
      ctx.font = 'bold 14px sans-serif';
    });

    // Draw map connections overlay
    if (showConnections) {
      drawConnections(ctx, viewW, viewH);
    }

    // Draw map border
    ctx.strokeStyle = '#ff0000';
    ctx.lineWidth = 2;
    ctx.strokeRect(-camera.x, -camera.y, mapData.width * TILE_SIZE, mapData.height * TILE_SIZE);
    ctx.lineWidth = 1;
  }, [mapData, camera, getTriggers, getEnemies, getNpcs, getPlayerStart, showConnections]);

  // Draw visual connections between maps
  const drawConnections = useCallback((ctx, viewW, viewH) => {
    const currentExits = getTriggers().filter(t => t.transition);

    // For each exit, draw a line to show where it goes
    currentExits.forEach(exit => {
      const targetMapId = exit.transition?.map;
      if (!targetMapId || !MAPS[targetMapId]) return;

      const targetMap = MAPS[targetMapId];
      const targetX = exit.transition.x;
      const targetY = exit.transition.y;

      // Draw exit info text
      const tx = exit.x * TILE_SIZE - camera.x + TILE_SIZE / 2;
      const ty = exit.y * TILE_SIZE - camera.y;
      ctx.fillStyle = 'rgba(233, 69, 96, 0.9)';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`→ ${targetMap.name}`, tx, ty - 8);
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
  }, [getTriggers, mapData]);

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
    const x = e.clientX - rect.left + camera.x;
    const y = e.clientY - rect.top + camera.y;

    const tileX = Math.floor(x / TILE_SIZE);
    const tileY = Math.floor(y / TILE_SIZE);

    if (tileX < 0 || tileX >= mapData.width || tileY < 0 || tileY >= mapData.height) {
      setClickMenu(null);
      return;
    }

    if (tool === TOOLS.TILES) {
      // Paint tile
      setIsDragging(true);
      const newTiles = [...mapData.tiles];
      const newRow = [...newTiles[tileY]];
      newRow[tileX] = selectedTile;
      newTiles[tileY] = newRow;
      setMapData({ ...mapData, tiles: newTiles });
    } else if (tool === TOOLS.TRIGGERS) {
      // Show click menu for trigger placement
      setClickMenu({
        tileX,
        tileY,
        screenX: e.clientX - rect.left,
        screenY: e.clientY - rect.top,
      });
    } else if (tool === TOOLS.ENEMIES) {
      // Place enemy directly (like tiles)
      if (selectedEnemy) {
        addEnemy(tileX, tileY);
      }
    } else if (tool === TOOLS.NPCS) {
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
  }, [mapData, selectedTile, camera, tool]);

  const handleMouseDown = (e) => {
    handleCanvasClick(e);
  };

  const handleMouseMove = (e) => {
    if (isDragging && tool === TOOLS.TILES) {
      const canvas = canvasRef.current;
      if (!canvas || !mapData) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left + camera.x;
      const y = e.clientY - rect.top + camera.y;
      const tileX = Math.floor(x / TILE_SIZE);
      const tileY = Math.floor(y / TILE_SIZE);

      if (tileX >= 0 && tileX < mapData.width && tileY >= 0 && tileY < mapData.height) {
        const newTiles = [...mapData.tiles];
        const newRow = [...newTiles[tileY]];
        newRow[tileX] = selectedTile;
        newTiles[tileY] = newRow;
        setMapData({ ...mapData, tiles: newTiles });
      }
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
    setClickMenu(null);
  };

  // Handle right-click for removal
  const handleContextMenu = useCallback((e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas || !mapData) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left + camera.x;
    const y = e.clientY - rect.top + camera.y;
    const tileX = Math.floor(x / TILE_SIZE);
    const tileY = Math.floor(y / TILE_SIZE);

    if (tileX < 0 || tileX >= mapData.width || tileY < 0 || tileY >= mapData.height) return;

    if (tool === TOOLS.ENEMIES) {
      // Remove enemy at position
      removeEnemyAt(tileX, tileY);
    } else if (tool === TOOLS.NPCS) {
      // Remove NPC at position
      removeNpcAt(tileX, tileY);
    }
  }, [mapData, camera, tool]);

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

  // Remove trigger at position
  const removeTrigger = () => {
    if (!clickMenu) return;
    const newEntities = (mapData.entities || []).filter(e => !(e.x === clickMenu.tileX && e.y === clickMenu.tileY));
    setMapData({ ...mapData, entities: newEntities });
    setClickMenu(null);
  };

  // Camera controls
  const handleKeyDown = (e) => {
    // Don't move camera if typing in an input
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
      return;
    }

    const step = TILE_SIZE * 4;
    switch(e.key) {
      case 'ArrowUp':
      case 'w':
        setCamera(c => ({ ...c, y: Math.max(-mapData.height * TILE_SIZE + 400, c.y - step) }));
        e.preventDefault();
        break;
      case 'ArrowDown':
      case 's':
        setCamera(c => ({ ...c, y: c.y + step }));
        e.preventDefault();
        break;
      case 'ArrowLeft':
      case 'a':
        setCamera(c => ({ ...c, x: Math.max(-mapData.width * TILE_SIZE + 400, c.x - step) }));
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
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, []);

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
            </select>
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
          <div className="npc-inspector">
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
              <label className="inspector-checkbox">
                <input
                  key={`npc-quest-${selectedNpcEntity?.x}-${selectedNpcEntity?.y}`}
                  type="checkbox"
                  defaultChecked={selectedNpcEntity.quest || false}
                  onChange={(e) => updateNpcField('quest', e.target.checked)}
                />
                Has Quest?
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

          {/* Click Menu for Triggers only */}
          {clickMenu && tool === TOOLS.TRIGGERS && (
            <div
              className="click-menu"
              style={{ left: clickMenu.screenX, top: clickMenu.screenY }}
            >
              <div className="click-menu-item" onClick={setExitTrigger}>
                <span className="menu-icon exit-icon">X</span>
                Add Exit Point
              </div>
              <div className="click-menu-divider"></div>
              <div className="click-menu-item click-menu-danger" onClick={removeTrigger}>
                🗑️ Remove Trigger
              </div>
              <div className="click-menu-item" onClick={() => setClickMenu(null)}>
                ✖️ Cancel
              </div>
            </div>
          )}

          {/* Click Menu for NPCs */}
          {clickMenu && tool === TOOLS.NPCS && (
            <div
              className="click-menu"
              style={{ left: clickMenu.screenX, top: clickMenu.screenY }}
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
                  <h2>Create Bidirectional Exit</h2>
                  <button className="modal-close" onClick={() => setExitModal(null)}>✕</button>
                </div>

                <div className="exit-modal-body">
                  <p className="exit-modal-info">
                    Create an exit from <strong>{mapData.name}</strong> ({exitModal.sourceX}, {exitModal.sourceY})
                    <br />to another map with automatic return path.
                  </p>

                  <div className="exit-modal-section">
                    <h3>1. Select Target Map</h3>
                    <div className="map-list">
                      {Object.entries(MAPS).filter(([id]) => id !== selectedMapId).map(([id, m]) => (
                        <div
                          key={id}
                          className={`map-option ${exitModal.selectedTarget === id ? 'selected' : ''}`}
                          onClick={() => setExitModal({ ...exitModal, selectedTarget: id, showPoints: true })}
                        >
                          <div className="map-option-name">{m.name}</div>
                          <div className="map-option-id">{id}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {exitModal.selectedTarget && (
                    <div className="exit-modal-section">
                      <h3>2. Select Entry Point on {MAPS[exitModal.selectedTarget].name}</h3>
                      <div className="entry-point-list">
                        {/* Current entry point */}
                        <div
                          className={`entry-point-option ${exitModal.selectedEntry === 'current' ? 'selected' : ''}`}
                          onClick={() => setExitModal({ ...exitModal, selectedEntry: 'current', returnX: MAPS[exitModal.selectedTarget].playerStart?.x, returnY: MAPS[exitModal.selectedTarget].playerStart?.y })}
                        >
                          <div className="entry-point-name">
                            Current Entry ({MAPS[exitModal.selectedTarget].playerStart?.x}, {MAPS[exitModal.selectedTarget].playerStart?.y})
                          </div>
                          <div className="entry-point-desc">Player spawn point</div>
                        </div>

                        {/* Existing exits on target map that could be return points */}
                        {MAPS[exitModal.selectedTarget]?.entities?.filter(e => e.transition).map((entity, idx) => (
                          <div
                            key={idx}
                            className={`entry-point-option ${exitModal.selectedEntry === `existing_${idx}` ? 'selected' : ''}`}
                            onClick={() => setExitModal({ ...exitModal, selectedEntry: `existing_${idx}`, returnX: entity.transition?.x, returnY: entity.transition?.y })}
                          >
                            <div className="entry-point-name">
                              {entity.transition?.map === selectedMapId
                                ? `↩️ Back to ${mapData.name} (${entity.transition?.x}, ${entity.transition?.y})`
                                : `Exit to ${MAPS[entity.transition?.map]?.name || entity.transition?.map} (${entity.transition?.x}, ${entity.transition?.y})`
                              }
                            </div>
                            <div className="entry-point-desc">Existing connection</div>
                          </div>
                        ))}
                      </div>

                      <div className="exit-modal-footer">
                        {exitModal.selectedEntry && (
                          <button
                            className="btn-confirm"
                            onClick={() => confirmExit(
                              exitModal.selectedTarget,
                              exitModal.returnX || MAPS[exitModal.selectedTarget].playerStart?.x,
                              exitModal.returnY || MAPS[exitModal.selectedTarget].playerStart?.y,
                              exitModal.sourceX,
                              exitModal.sourceY
                            )}
                          >
                            ✓ Create Bidirectional Exit
                          </button>
                        )}
                        </div>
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
