import { useRef, useEffect, useCallback } from 'react';
import { useGame } from '../hooks/useGameState';
import { TILE_TYPES } from '../data/tileTypes';
import { getMapData } from './MapCanvas';

const MAX_WIDTH = 160;

export default function MiniMap({ animPos, enemyPositions = [] }) {
  const canvasRef = useRef(null);
  const { state } = useGame();
  const { currentMap, playerPos, removedEntities, modifiedTiles } = state;

  const mapData = getMapData(currentMap);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !mapData) return;
    const ctx = canvas.getContext('2d');

    const tileSize = Math.max(2, Math.floor(MAX_WIDTH / mapData.width));
    const w = mapData.width * tileSize;
    const h = mapData.height * tileSize;

    canvas.width = w;
    canvas.height = h;

    ctx.clearRect(0, 0, w, h);

    // Draw tiles
    for (let y = 0; y < mapData.height; y++) {
      for (let x = 0; x < mapData.width; x++) {
        // Check for modified tiles
        const mod = modifiedTiles.find(m => m.mapId === currentMap && m.x === x && m.y === y);
        const tileId = mod ? mod.newTile : (mapData.tiles[y]?.[x] ?? 1);
        const tileDef = TILE_TYPES[tileId] || TILE_TYPES[1];
        ctx.fillStyle = tileDef.color;
        ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
      }
    }

    // Draw non-enemy entities as small dots
    const activeEntities = mapData.entities.filter(e => !removedEntities.includes(e.id));
    const dotSize = Math.max(2, tileSize - 1);
    for (const entity of activeEntities) {
      if (entity.type === 'trigger' || entity.type === 'enemy') continue;
      let dotColor;
      if (entity.type === 'npc') dotColor = '#4ecca3';
      else if (entity.type === 'item') dotColor = '#8be9fd';
      else continue;

      ctx.fillStyle = dotColor;
      ctx.fillRect(
        entity.x * tileSize + (tileSize - dotSize) / 2,
        entity.y * tileSize + (tileSize - dotSize) / 2,
        dotSize, dotSize
      );
    }

    // Draw enemies at dynamic positions
    for (const ep of enemyPositions) {
      if (removedEntities.includes(ep.id)) continue;
      ctx.fillStyle = ep.aggroed ? '#ff3333' : '#e94560';
      ctx.fillRect(
        ep.x * tileSize + (tileSize - dotSize) / 2,
        ep.y * tileSize + (tileSize - dotSize) / 2,
        dotSize, dotSize
      );
    }

    // Draw player
    const px = animPos ? animPos.x : playerPos.x;
    const py = animPos ? animPos.y : playerPos.y;
    const playerSize = Math.max(3, tileSize);
    ctx.fillStyle = '#f0c040';
    ctx.fillRect(
      px * tileSize + (tileSize - playerSize) / 2,
      py * tileSize + (tileSize - playerSize) / 2,
      playerSize, playerSize
    );
    // White border for visibility
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      px * tileSize + (tileSize - playerSize) / 2,
      py * tileSize + (tileSize - playerSize) / 2,
      playerSize, playerSize
    );
  }, [mapData, playerPos, animPos, removedEntities, modifiedTiles, currentMap, enemyPositions]);

  useEffect(() => {
    draw();
  }, [draw]);

  if (!mapData) return null;

  return (
    <div className="minimap">
      <canvas ref={canvasRef} className="minimap-canvas" />
      <span className="minimap-label">{mapData.name}</span>
    </div>
  );
}
