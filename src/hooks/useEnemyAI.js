import { useState, useEffect, useRef, useCallback } from 'react';
import { useGame } from './useGameState';
import { TILE_TYPES } from '../data/tileTypes';
import { getMapData } from '../components/MapCanvas';
import enemiesData from '../data/enemies.json';

const ENEMY_DEFS = {};
for (const e of enemiesData) ENEMY_DEFS[e.id] = e;

const AI_TICK = 500; // ms between enemy AI updates

function manhattan(x1, y1, x2, y2) {
  return Math.abs(x1 - x2) + Math.abs(y1 - y2);
}

function isTileWalkable(mapData, x, y, modifiedTiles, currentMap) {
  if (x < 0 || x >= mapData.width || y < 0 || y >= mapData.height) return false;
  const mod = modifiedTiles.find(m => m.mapId === currentMap && m.x === x && m.y === y);
  const tileId = mod ? mod.newTile : (mapData.tiles[y]?.[x] ?? 1);
  const tileDef = TILE_TYPES[tileId];

  // Check for decoration at this position
  const decorationId = mapData.decorations?.[y]?.[x];
  const decorationDef = decorationId ? TILE_TYPES[decorationId] : null;

  // Use decoration's walkability if present, otherwise use base tile's walkability
  if (decorationDef) {
    return decorationDef.walkable;
  }
  return tileDef && tileDef.walkable;
}

export function useEnemyAI(onEnemyCatchPlayer) {
  const { state } = useGame();
  const { playerPos, currentMap, removedEntities, modifiedTiles, dialogue, modalOpen, combat } = state;
  const [enemyPositions, setEnemyPositions] = useState([]);
  const positionsRef = useRef([]);
  const soundCache = useRef({});

  // Keep refs for values that change frequently so the interval isn't recreated
  const playerPosRef = useRef(playerPos);
  const removedEntitiesRef = useRef(removedEntities);
  const modifiedTilesRef = useRef(modifiedTiles);
  const catchCallbackRef = useRef(onEnemyCatchPlayer);
  const pausedRef = useRef(false);

  useEffect(() => { playerPosRef.current = playerPos; }, [playerPos]);
  useEffect(() => { removedEntitiesRef.current = removedEntities; }, [removedEntities]);
  useEffect(() => { modifiedTilesRef.current = modifiedTiles; }, [modifiedTiles]);
  useEffect(() => { catchCallbackRef.current = onEnemyCatchPlayer; }, [onEnemyCatchPlayer]);
  useEffect(() => { pausedRef.current = !!(dialogue || modalOpen || combat); }, [dialogue, modalOpen, combat]);

  // Initialize enemy positions when map changes
  useEffect(() => {
    const mapData = getMapData(currentMap);
    if (!mapData) {
      setEnemyPositions([]);
      positionsRef.current = [];
      return;
    }

    const enemies = mapData.entities
      .filter(e => e.type === 'enemy' && !removedEntitiesRef.current.includes(e.id))
      .map(e => {
        const def = ENEMY_DEFS[e.enemyId] || {};
        return {
          id: e.id,
          entityId: e.enemyId,
          x: e.x,
          y: e.y,
          aggroed: false,
          aggroRange: def.aggroRange || 5,
          speed: def.speed || 1,
          dialogue: e.dialogue || null,
        };
      });

    positionsRef.current = enemies;
    setEnemyPositions([...enemies]);
  }, [currentMap]);

  // Remove defeated enemies from tracking
  useEffect(() => {
    const filtered = positionsRef.current.filter(e => !removedEntities.includes(e.id));
    if (filtered.length !== positionsRef.current.length) {
      positionsRef.current = filtered;
      setEnemyPositions([...filtered]);
    }
  }, [removedEntities]);

  // Play aggro sound
  const playAggroSound = useCallback((enemyId) => {
    const path = `/sounds/${enemyId}_aggro.mp3`;
    try {
      if (!soundCache.current[path]) {
        soundCache.current[path] = new Audio(path);
        soundCache.current[path].volume = 0.5;
      }
      const audio = soundCache.current[path];
      audio.currentTime = 0;
      audio.play().catch(() => {});
    } catch {
      // Silently fail if audio not supported
    }
  }, []);

  // AI tick loop — only recreated when map changes
  useEffect(() => {
    const mapData = getMapData(currentMap);
    if (!mapData) return;

    const interval = setInterval(() => {
      // Pause AI during dialogue, modals, or combat
      if (pausedRef.current) return;

      const positions = positionsRef.current;
      if (positions.length === 0) return;

      const pPos = playerPosRef.current;
      const removed = removedEntitiesRef.current;
      const modTiles = modifiedTilesRef.current;

      let changed = false;
      let caughtEnemy = null;

      const newPositions = positions.map(enemy => {
        if (removed.includes(enemy.id)) return enemy;

        const dist = manhattan(enemy.x, enemy.y, pPos.x, pPos.y);

        // Check aggro
        if (!enemy.aggroed && dist <= enemy.aggroRange) {
          changed = true;
          playAggroSound(enemy.entityId);
          enemy = { ...enemy, aggroed: true };
        }

        // Chase if aggroed
        if (enemy.aggroed) {
          // If already on player tile, trigger combat
          if (enemy.x === pPos.x && enemy.y === pPos.y) {
            caughtEnemy = enemy;
            return enemy;
          }

          let newX = enemy.x;
          let newY = enemy.y;

          for (let step = 0; step < enemy.speed; step++) {
            const dx = pPos.x - newX;
            const dy = pPos.y - newY;

            if (dx === 0 && dy === 0) break;

            // Determine primary and secondary moves
            let moves;
            if (Math.abs(dx) >= Math.abs(dy)) {
              moves = [
                { x: newX + Math.sign(dx), y: newY },
                { x: newX, y: newY + Math.sign(dy || 1) },
              ];
            } else {
              moves = [
                { x: newX, y: newY + Math.sign(dy) },
                { x: newX + Math.sign(dx || 1), y: newY },
              ];
            }

            let moved = false;
            for (const move of moves) {
              if (!isTileWalkable(mapData, move.x, move.y, modTiles, currentMap)) continue;

              // Check if another enemy is already there (avoid stacking)
              const blocked = positions.some(
                other => other.id !== enemy.id && other.x === move.x && other.y === move.y
              );
              if (blocked) continue;

              // Check if NPC is there
              const npcBlocking = mapData.entities.some(
                e => e.type === 'npc' && e.x === move.x && e.y === move.y && !removed.includes(e.id)
              );
              if (npcBlocking) continue;

              newX = move.x;
              newY = move.y;
              moved = true;
              break;
            }

            if (!moved) break;

            // Check if reached player after this step
            if (newX === pPos.x && newY === pPos.y) {
              break;
            }
          }

          if (newX !== enemy.x || newY !== enemy.y) {
            changed = true;
            enemy = { ...enemy, x: newX, y: newY };

            // Check if reached player
            if (newX === pPos.x && newY === pPos.y) {
              caughtEnemy = enemy;
            }
          }
        }

        return enemy;
      });

      if (changed) {
        positionsRef.current = newPositions;
        setEnemyPositions([...newPositions]);
      }

      if (caughtEnemy && catchCallbackRef.current) {
        catchCallbackRef.current(caughtEnemy);
      }
    }, AI_TICK);

    return () => clearInterval(interval);
  }, [currentMap, playAggroSound]);

  return enemyPositions;
}
