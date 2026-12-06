import fs from 'node:fs';
import path from 'node:path';
import type { DbDriver, DeleteOptions, Row, SelectOptions } from './types';
import { assertSafeDelete } from './types';

/* Local JSON file: used in dev, in tests, and (ephemeral, in /tmp) on Vercel without Supabase. */

type Tables = Record<string, Row[]>;

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const isLess = (a: unknown, b: unknown): boolean => (a as number) < (b as number);
const isGreater = (a: unknown, b: unknown): boolean => (a as number) > (b as number);

function matches(row: Row, options: DeleteOptions): boolean {
  const equals = Object.entries(options.eq || {});
  const lessThan = Object.entries(options.lt || {});
  return (
    equals.every(([column, value]) => String(row[column]) === String(value)) &&
    lessThan.every(([column, value]) => isLess(row[column], value))
  );
}

export function createFileDriver(filePath: string): DbDriver {
  const read = (): Tables => {
    try {
      return JSON.parse(fs.readFileSync(filePath, 'utf8')) as Tables;
    } catch {
      return {};
    }
  };
  const write = (tables: Tables) => {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(tables));
  };

  return {
    async select(table, options: SelectOptions = {}) {
      let result = (read()[table] || []).filter((row) => matches(row, options));
      if (options.order) {
        const [column, direction] = options.order.split('.');
        const sign = direction === 'desc' ? -1 : 1;
        result = result.slice().sort((x, y) => {
          const order = isGreater(x[column], y[column]) ? 1 : isLess(x[column], y[column]) ? -1 : 0;
          return order * sign;
        });
      }
      result = result.slice(options.offset || 0);
      if (options.limit != null) result = result.slice(0, options.limit);
      return clone(result);
    },
    async upsert(table, row, conflictColumns) {
      const tables = read();
      const rows = tables[table] || (tables[table] = []);
      const keys = conflictColumns.split(',');
      const index = rows.findIndex((existing) => keys.every((key) => existing[key] === row[key]));
      if (index < 0) rows.push(clone(row));
      else Object.assign(rows[index], clone(row));
      write(tables);
      return clone(index < 0 ? row : rows[index]);
    },
    async insert(table, row) {
      const tables = read();
      const rows = tables[table] || (tables[table] = []);
      const inserted = clone(row);
      if (inserted.id == null) {
        inserted.id =
          rows.reduce((max, existing) => Math.max(max, Number(existing.id) || 0), 0) + 1;
      }
      rows.push(inserted);
      write(tables);
      return clone(inserted);
    },
    async delete(table, options: DeleteOptions) {
      assertSafeDelete(options);
      const tables = read();
      const rows = tables[table] || [];
      const removed = rows.filter((row) => matches(row, options));
      tables[table] = rows.filter((row) => !matches(row, options));
      write(tables);
      return clone(removed);
    },
    async rpc(functionName) {
      throw new Error('rpc_unavailable_in_file_mode: ' + functionName);
    },
  };
}
