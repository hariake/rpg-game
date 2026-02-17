import { useEffect, useRef, useState, useCallback } from 'react';
import { useGame } from './useGameState';
import { TILE_TYPES } from '../data/tileTypes';
import { getMapData } from '../components/MapCanvas';

const MOVE_INTERVAL = 150; // ms between moves when key held

const DIR_MAP = {
  ArrowUp: { dx: 0, dy: -1, facing: 'up' },
  ArrowDown: { dx: 0, dy: 1, facing: 'down' },
  ArrowLeft: { dx: -1, dy: 0, facing: 'left' },
  ArrowRight: { dx: 1, dy: 0, facing: 'right' },
  w: { dx: 0, dy: -1, facing: 'up' },
  W: { dx: 0, dy: -1, facing: 'up' },
  s: { dx: 0, dy: 1, facing: 'down' },
  S: { dx: 0, dy: 1, facing: 'down' },
  a: { dx: -1, dy: 0, facing: 'left' },
  A: { dx: -1, dy: 0, facing: 'left' },
  d: { dx: 1, dy: 0, facing: 'right' },
  D: { dx: 1, dy: 0, facing: 'right' },
};

export function useMapMovement(onStepOnTile, enemyPositions = [], onBumpEnemy, onInteract) {
  const { state, dispatch } = useGame();
  const { playerPos, currentMap, modifiedTiles, dialogue, modalOpen, lootModalOpen } = state;
  const [animPos, setAnimPos] = useState(null);
  const keysDown = useRef(new Set());
  const moveTimer = useRef(null);
  const lastMoveTime = useRef(0);
  const lastInteractTime = useRef(0);
  const INTERACT_COOLDOWN = 200;

  const getEffectiveTile = useCallback((mapData, x, y) => {
    const mod = modifiedTiles.find(m => m.mapId === currentMap && m.x === x && m.y === y);
    if (mod) return mod.newTile;
    return mapData.tiles[y]?.[x] ?? 1;
  }, [modifiedTiles, currentMap]);

  const tryMove = useCallback((dir) => {
    // Block movement during dialogue or modals
    if (dialogue || modalOpen) return;

    const now = Date.now();
    if (now - lastMoveTime.current < MOVE_INTERVAL) return;
    lastMoveTime.current = now;

    const mapData = getMapData(currentMap);
    if (!mapData) return;

    const newX = playerPos.x + dir.dx;
    const newY = playerPos.y + dir.dy;

    // Always update facing
    dispatch({ type: 'MOVE_PLAYER', x: playerPos.x, y: playerPos.y, facing: dir.facing });

    // Check bounds
    if (newX < 0 || newX >= mapData.width || newY < 0 || newY >= mapData.height) return;

    // Check tile walkability
    const tileId = getEffectiveTile(mapData, newX, newY);
    const tileDef = TILE_TYPES[tileId];

    // Check for decoration at this position
    const decorationId = mapData.decorations?.[newY]?.[newX];
    const decorationDef = decorationId ? TILE_TYPES[decorationId] : null;

    // Use decoration's walkability if present, otherwise use base tile's walkability
    const walkableTile = decorationDef ? decorationDef.walkable : tileDef?.walkable;
    if (walkableTile === false) return;

    // Check if an NPC blocks movement (static positions)
    const blockingNpc = mapData.entities.find(
      e => e.x === newX && e.y === newY && !state.removedEntities.includes(e.id) && e.type === 'npc'
    );

    if (blockingNpc) {
      if (onStepOnTile) onStepOnTile(newX, newY, true, playerPos.x, playerPos.y);
      return;
    }

    // Check if a moving enemy is at the destination (dynamic positions)
    const blockingEnemy = enemyPositions.find(
      e => e.x === newX && e.y === newY && !state.removedEntities.includes(e.id)
    );

    if (blockingEnemy) {
      if (onBumpEnemy) onBumpEnemy(blockingEnemy);
      return;
    }

    // Animate movement
    setAnimPos({ x: playerPos.x, y: playerPos.y });
    dispatch({ type: 'MOVE_PLAYER', x: newX, y: newY, facing: dir.facing });

    // Smooth animation
    const startTime = Date.now();
    const fromX = playerPos.x;
    const fromY = playerPos.y;
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const t = Math.min(elapsed / 120, 1);
      const eased = t * (2 - t); // ease-out
      setAnimPos({
        x: fromX + (newX - fromX) * eased,
        y: fromY + (newY - fromY) * eased,
      });
      if (t < 1) {
        requestAnimationFrame(animate);
      } else {
        setAnimPos(null);
      }
    };
    requestAnimationFrame(animate);

    // Trigger tile interaction
    if (onStepOnTile) onStepOnTile(newX, newY, false, fromX, fromY);
  }, [playerPos, currentMap, dispatch, dialogue, modalOpen, getEffectiveTile, onStepOnTile, state.removedEntities, enemyPositions, onBumpEnemy]);

  const processKeys = useCallback(() => {
    for (const key of keysDown.current) {
      const dir = DIR_MAP[key];
      if (dir) {
        tryMove(dir);
        break; // Only process one direction at a time
      }
    }
  }, [tryMove]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (DIR_MAP[e.key]) {
        e.preventDefault();
        keysDown.current.add(e.key);
        processKeys();

        if (!moveTimer.current) {
          moveTimer.current = setInterval(processKeys, MOVE_INTERVAL);
        }
      } else if ((e.key === 'e' || e.key === 'E') && onInteract) {
        e.preventDefault();
        const now = Date.now();
        if (now - lastInteractTime.current >= INTERACT_COOLDOWN) {
          lastInteractTime.current = now;
          onInteract();
        }
      }
    };

    const handleKeyUp = (e) => {
      keysDown.current.delete(e.key);
      if (keysDown.current.size === 0 && moveTimer.current) {
        clearInterval(moveTimer.current);
        moveTimer.current = null;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (moveTimer.current) {
        clearInterval(moveTimer.current);
        moveTimer.current = null;
      }
    };
  }, [processKeys]);

  return { animPos };
}
