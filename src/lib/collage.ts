import type { CollageTile } from './model/types';

export interface PlacedTile {
  tile: CollageTile;
  col: number;
  row: number;
  colSpan: number;
  rowSpan: number;
}

export interface CollageLayout {
  cols: number;
  rows: number;
  placed: PlacedTile[];
}

/** How many columns a half-page collage uses for a given number of images. */
export function collageColumns(count: number): number {
  if (count <= 1) return 1;
  if (count <= 6) return 2;
  return 3;
}

/**
 * Lays tiles out on a grid in order, honoring "wide" and "tall", then grows tiles
 * into any holes left over, so the collage is always a solid block edge to edge.
 */
export function layoutCollage(tiles: CollageTile[]): CollageLayout {
  const cols = collageColumns(tiles.length);
  const grid: (PlacedTile | null)[][] = [];
  const cell = (r: number, c: number) => (grid[r] ??= Array(cols).fill(null))[c];
  const take = (p: PlacedTile) => {
    for (let r = p.row; r < p.row + p.rowSpan; r++) for (let c = p.col; c < p.col + p.colSpan; c++) (grid[r] ??= Array(cols).fill(null))[c] = p;
  };
  const fits = (r: number, c: number, w: number, h: number) => {
    if (c + w > cols) return false;
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if (cell(y, x)) return false;
    return true;
  };

  const placed: PlacedTile[] = [];
  for (const tile of tiles) {
    const w = tile.wide ? Math.min(2, cols) : 1;
    const h = tile.tall ? 2 : 1;
    let done = false;
    for (let r = 0; !done; r++) {
      for (let c = 0; c < cols && !done; c++) {
        if (fits(r, c, w, h)) {
          const p = { tile, col: c, row: r, colSpan: w, rowSpan: h };
          take(p);
          placed.push(p);
          done = true;
        }
      }
    }
  }

  const rows = grid.length;
  // Fill holes: grow the tile to the left of a hole sideways, otherwise the one above it downward.
  for (let pass = 0; pass < cols * rows; pass++) {
    let changed = false;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (cell(r, c)) continue;
        const left = c > 0 ? cell(r, c - 1) : null;
        if (left && left.col + left.colSpan === c && columnFree(left.row, left.rowSpan, c)) {
          left.colSpan++;
          take(left);
          changed = true;
          continue;
        }
        const up = r > 0 ? cell(r - 1, c) : null;
        if (up && up.row + up.rowSpan === r && rowFree(r, up.col, up.colSpan)) {
          up.rowSpan++;
          take(up);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  function columnFree(row: number, h: number, c: number) {
    for (let y = row; y < row + h; y++) if (cell(y, c)) return false;
    return true;
  }
  function rowFree(r: number, col: number, w: number) {
    for (let x = col; x < col + w; x++) if (cell(r, x)) return false;
    return true;
  }

  return { cols, rows: Math.max(rows, 1), placed };
}

export const clampPct = (n: number, min = 0, max = 100) => Math.min(max, Math.max(min, Math.round(n * 10) / 10));
