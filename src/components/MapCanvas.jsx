import { useRef, useEffect, useCallback, useState } from 'react';
import { useGame } from '../hooks/useGameState';
import { TILE_SIZE, TILE_TYPES, ENTITY_COLORS, ENTITY_SPRITES, getSprite, DECORATION_TILES } from '../data/tileTypes';
import dungeonMap from '../data/maps/dungeon.json';
import forestMap from '../data/maps/forest.json';
import arddiffMap from '../data/maps/arddiff.json';
import darkForestMap from '../data/maps/dark_forest.json';
import dungeonFloor1Map from '../data/maps/dungeon_floor1.json';
import dungeonFloor2Map from '../data/maps/dungeon_floor2.json';
import dungeonFloor3Map from '../data/maps/dungeon_floor3.json';
import dungeonFloor4Map from '../data/maps/dungeon_floor4.json';
import dungeonFloor5Map from '../data/maps/dungeon_floor5.json';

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

export function getMapData(mapId) {
  return MAPS[mapId] || null;
}

export default function MapCanvas({ animPos, enemyPositions = [] }) {
  const canvasRef = useRef(null);
  const { state } = useGame();
  const { currentMap, playerPos, removedEntities, modifiedTiles } = state;

  const mapData = MAPS[currentMap];

  const getEffectiveTile = useCallback((x, y) => {
    const mod = modifiedTiles.find(m => m.mapId === currentMap && m.x === x && m.y === y);
    if (mod) return mod.newTile;
    return mapData.tiles[y]?.[x] ?? 1;
  }, [mapData, modifiedTiles, currentMap]);

  // Get decoration at position (if any)
  const getDecorationAt = useCallback((x, y) => {
    return mapData.decorations?.[y]?.[x];
  }, [mapData]);

  // Filter containers for current map
  const currentContainers = (state.containers || []).filter(c => c.mapId === currentMap);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !mapData) return;
    const ctx = canvas.getContext('2d');

    const viewW = canvas.width;
    const viewH = canvas.height;

    // Camera: center on player
    const px = animPos ? animPos.x : playerPos.x;
    const py = animPos ? animPos.y : playerPos.y;
    const camX = px * TILE_SIZE - viewW / 2 + TILE_SIZE / 2;
    const camY = py * TILE_SIZE - viewH / 2 + TILE_SIZE / 2;

    ctx.clearRect(0, 0, viewW, viewH);
    ctx.imageSmoothingEnabled = false; // Keep pixel art crisp

    // Draw tiles
    const startCol = Math.max(0, Math.floor(camX / TILE_SIZE));
    const endCol = Math.min(mapData.width, Math.ceil((camX + viewW) / TILE_SIZE) + 1);
    const startRow = Math.max(0, Math.floor(camY / TILE_SIZE));
    const endRow = Math.min(mapData.height, Math.ceil((camY + viewH) / TILE_SIZE) + 1);

    // Draw tiles in two passes: base tiles first, then decorations on top
    for (let row = startRow; row < endRow; row++) {
      for (let col = startCol; col < endCol; col++) {
        const tileId = getEffectiveTile(col, row);
        const tileDef = TILE_TYPES[tileId] || TILE_TYPES[1];
        const screenX = col * TILE_SIZE - camX;
        const screenY = row * TILE_SIZE - camY;

        // Skip decoration tiles in first pass (they're drawn in second pass)
        if (DECORATION_TILES.includes(tileId)) continue;

        // Draw tree with grass underneath
        if (tileId === 4) {
          const grassTile = TILE_TYPES[3];
          const grassSprite = grassTile.sprite ? getSprite(grassTile.sprite) : null;
          if (grassSprite) {
            ctx.drawImage(grassSprite, screenX, screenY, TILE_SIZE, TILE_SIZE);
          } else {
            ctx.fillStyle = grassTile.color;
            ctx.fillRect(screenX, screenY, TILE_SIZE, TILE_SIZE);
          }
        }

        // Try to draw sprite, fall back to color
        const sprite = tileDef.sprite ? getSprite(tileDef.sprite) : null;
        if (sprite) {
          ctx.drawImage(sprite, screenX, screenY, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = tileDef.color;
          ctx.fillRect(screenX, screenY, TILE_SIZE, TILE_SIZE);
        }

        // Subtle grid lines
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.strokeRect(screenX, screenY, TILE_SIZE, TILE_SIZE);
      }
    }

    // Second pass: draw decorations on top
    for (let row = startRow; row < endRow; row++) {
      for (let col = startCol; col < endCol; col++) {
        const screenX = col * TILE_SIZE - camX;
        const screenY = row * TILE_SIZE - camY;

        // Check for decoration in the decorations layer
        const decorationTileId = getDecorationAt(col, row);
        if (decorationTileId) {
          const decorationDef = TILE_TYPES[decorationTileId];
          if (decorationDef) {
            const sprite = decorationDef.sprite ? getSprite(decorationDef.sprite) : null;
            if (sprite) {
              ctx.drawImage(sprite, screenX, screenY, TILE_SIZE, TILE_SIZE);
            } else {
              ctx.fillStyle = decorationDef.color;
              ctx.fillRect(screenX, screenY, TILE_SIZE, TILE_SIZE);
            }
          }
        }

        // Also check if the tile itself is a decoration (for backward compatibility)
        const tileId = getEffectiveTile(col, row);
        if (DECORATION_TILES.includes(tileId)) {
          const tileDef = TILE_TYPES[tileId] || TILE_TYPES[1];
          const sprite = tileDef.sprite ? getSprite(tileDef.sprite) : null;
          if (sprite) {
            ctx.drawImage(sprite, screenX, screenY, TILE_SIZE, TILE_SIZE);
          } else {
            ctx.fillStyle = tileDef.color;
            ctx.fillRect(screenX, screenY, TILE_SIZE, TILE_SIZE);
          }
        }
      }
    }

    // Draw non-enemy entities (NPCs, items)
    const activeEntities = mapData.entities.filter(e => !removedEntities.includes(e.id));

    for (const entity of activeEntities) {
      if (entity.type === 'trigger' || entity.type === 'enemy') continue;

      const screenX = entity.x * TILE_SIZE - camX;
      const screenY = entity.y * TILE_SIZE - camY;

      if (screenX < -TILE_SIZE || screenX > viewW || screenY < -TILE_SIZE || screenY > viewH) continue;

      let entitySpritePath = null;
      if (entity.type === 'npc') {
        entitySpritePath = `/sprites/npc/${entity.id}.png`;
      } else if (entity.type === 'item') {
        entitySpritePath = '/sprites/chest.png';
      }

      const entitySprite = entitySpritePath ? getSprite(entitySpritePath) : null;

      if (entitySprite) {
        ctx.drawImage(entitySprite, screenX, screenY, TILE_SIZE, TILE_SIZE);
        // Check if NPC has quests to offer
        if (entity.type === 'npc' && entity.quests && Array.isArray(entity.quests)) {
          const hasAvailableQuest = entity.quests.some(quest =>
            quest.title && !state.quests.some(q => q.id === quest.id)
          );
          if (hasAvailableQuest) {
            ctx.fillStyle = '#f0c040';
            ctx.font = 'bold 16px Georgia';
            ctx.textAlign = 'center';
            ctx.fillText('!', screenX + TILE_SIZE / 2, screenY - 14);
          }
        }
        if (entity.type === 'npc' && entity.name) {
          ctx.fillStyle = '#fff';
          ctx.font = '9px Georgia';
          ctx.textAlign = 'center';
          ctx.fillText(entity.name.split(' ')[0], screenX + TILE_SIZE / 2, screenY - 2);
        }
      } else {
        const color = ENTITY_COLORS[entity.type] || '#fff';

        if (entity.type === 'item') {
          // Draw chest placeholder (brown rectangle)
          ctx.fillStyle = '#8B6914';
          ctx.fillRect(screenX + 16, screenY + 20, 32, 24);
          ctx.strokeStyle = '#5a4a0a';
          ctx.lineWidth = 2;
          ctx.strokeRect(screenX + 16, screenY + 20, 32, 24);
          ctx.lineWidth = 1;
          // Gold lock
          ctx.fillStyle = '#FFD700';
          ctx.fillRect(screenX + 28, screenY + 28, 8, 8);
        } else if (entity.type === 'npc') {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(screenX + TILE_SIZE / 2, screenY + TILE_SIZE / 2, 10, 0, Math.PI * 2);
          ctx.fill();

          // Check if NPC has quests to offer (new format: quests array)
          const hasAvailableQuest = entity.quests && Array.isArray(entity.quests) &&
            entity.quests.some(quest =>
              quest.title && !state.quests.some(q => q.id === quest.id)
            );

          if (hasAvailableQuest) {
            ctx.fillStyle = '#f0c040';
            ctx.font = 'bold 16px Georgia';
            ctx.textAlign = 'center';
            ctx.fillText('!', screenX + TILE_SIZE / 2, screenY - 14);
          }

          ctx.fillStyle = '#fff';
          ctx.font = '9px Georgia';
          ctx.textAlign = 'center';
          ctx.fillText(entity.name?.split(' ')[0] || 'NPC', screenX + TILE_SIZE / 2, screenY - 2);
        }
      }
    }

    // Draw loot containers
    for (const container of currentContainers) {
      const screenX = container.x * TILE_SIZE - camX;
      const screenY = container.y * TILE_SIZE - camY;

      if (screenX < -TILE_SIZE || screenX > viewW || screenY < -TILE_SIZE || screenY > viewH) continue;

      // Draw loot pouch sprite
      const pouchSprite = getSprite('/sprites/misc/pouch.png');
      if (pouchSprite) {
        ctx.drawImage(pouchSprite, screenX, screenY, TILE_SIZE, TILE_SIZE);
      } else {
        // Fallback: draw loot chest
        ctx.fillStyle = '#8B6914';
        ctx.fillRect(screenX + 14, screenY + 18, 36, 28);
        ctx.strokeStyle = '#5a4a0a';
        ctx.lineWidth = 2;
        ctx.strokeRect(screenX + 14, screenY + 18, 36, 28);
        ctx.lineWidth = 1;

        // Gold lock
        ctx.fillStyle = '#FFD700';
        ctx.fillRect(screenX + 30, screenY + 26, 10, 10);
      }

      // Glow effect to indicate it's lootable
      ctx.fillStyle = 'rgba(255, 215, 0, 0.2)';
      ctx.beginPath();
      ctx.arc(screenX + TILE_SIZE / 2, screenY + TILE_SIZE / 2, TILE_SIZE / 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw enemies at dynamic positions
    for (const ep of enemyPositions) {
      if (removedEntities.includes(ep.id)) continue;

      const screenX = ep.x * TILE_SIZE - camX;
      const screenY = ep.y * TILE_SIZE - camY;

      if (screenX < -TILE_SIZE || screenX > viewW || screenY < -TILE_SIZE || screenY > viewH) continue;

      const entitySpritePath = `/sprites/enemy/${ep.entityId}.png`;
      const entitySprite = getSprite(entitySpritePath);

      if (entitySprite) {
        ctx.drawImage(entitySprite, screenX, screenY, TILE_SIZE, TILE_SIZE);
      } else {
        ctx.fillStyle = ENTITY_COLORS.enemy;
        ctx.beginPath();
        const cx = screenX + TILE_SIZE / 2;
        ctx.moveTo(cx, screenY + 4);
        ctx.lineTo(cx + 10, screenY + TILE_SIZE - 4);
        ctx.lineTo(cx - 10, screenY + TILE_SIZE - 4);
        ctx.closePath();
        ctx.fill();
      }

      // Aggro indicator — red "!" above enemy
      if (ep.aggroed) {
        ctx.fillStyle = '#ff3333';
        ctx.font = 'bold 14px Georgia';
        ctx.textAlign = 'center';
        ctx.fillText('!', screenX + TILE_SIZE / 2, screenY - 4);
      }
    }

    // Draw player
    const playerScreenX = px * TILE_SIZE - camX;
    const playerScreenY = py * TILE_SIZE - camY;
    const playerSpritePath = ENTITY_SPRITES.player[state.facing] || ENTITY_SPRITES.player.down;
    const playerSprite = getSprite(playerSpritePath);

    if (playerSprite) {
      ctx.drawImage(playerSprite, playerScreenX, playerScreenY, TILE_SIZE, TILE_SIZE);
    } else {
      // Fallback placeholder
      ctx.fillStyle = ENTITY_COLORS.player;
      ctx.fillRect(playerScreenX + 4, playerScreenY + 2, TILE_SIZE - 8, TILE_SIZE - 4);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(playerScreenX + 4, playerScreenY + 2, TILE_SIZE - 8, TILE_SIZE - 4);
      ctx.lineWidth = 1;

      // Direction indicator
      ctx.fillStyle = '#fff';
      const dir = state.facing;
      const pcx = playerScreenX + TILE_SIZE / 2;
      const pcy = playerScreenY + TILE_SIZE / 2;
      ctx.beginPath();
      if (dir === 'up') {
        ctx.moveTo(pcx, pcy - 8);
        ctx.lineTo(pcx - 3, pcy - 3);
        ctx.lineTo(pcx + 3, pcy - 3);
      } else if (dir === 'down') {
        ctx.moveTo(pcx, pcy + 8);
        ctx.lineTo(pcx - 3, pcy + 3);
        ctx.lineTo(pcx + 3, pcy + 3);
      } else if (dir === 'left') {
        ctx.moveTo(pcx - 8, pcy);
        ctx.lineTo(pcx - 3, pcy - 3);
        ctx.lineTo(pcx - 3, pcy + 3);
      } else {
        ctx.moveTo(pcx + 8, pcy);
        ctx.lineTo(pcx + 3, pcy - 3);
        ctx.lineTo(pcx + 3, pcy + 3);
      }
      ctx.closePath();
      ctx.fill();
    }
  }, [mapData, playerPos, animPos, removedEntities, modifiedTiles, currentMap, getEffectiveTile, state.facing, enemyPositions]);

  useEffect(() => {
    draw();
  }, [draw]);

  // Resize canvas to fill container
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

  return (
    <canvas
      ref={canvasRef}
      className="map-canvas"
      style={{ display: 'block', width: '100%', height: '100%' }}
    />
  );
}
