export function tableGrid(table: HTMLTableElement) {
  const result: HTMLTableCellElement[][] = [];
  Array.from(table.rows).forEach((row, y) => {
    result[y] ??= [];
    let x = 0;
    Array.from(row.cells).forEach((cell) => {
      while (result[y][x]) x++;
      for (let dy = 0; dy < cell.rowSpan; dy++) {
        result[y + dy] ??= [];
        for (let dx = 0; dx < cell.colSpan; dx++) result[y + dy][x + dx] = cell;
      }

      x += cell.colSpan;
    });
  });

  return result;
}
