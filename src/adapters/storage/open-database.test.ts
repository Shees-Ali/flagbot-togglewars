import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openDatabase } from './open-database.js';

const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

describe('openDatabase', () => {
  it('creates missing folders and keeps data when opened again', () => {
    const folder = mkdtempSync(join(tmpdir(), 'flagbot-'));
    folders.push(folder);
    const path = join(folder, 'nested', 'flagbot.sqlite');

    const first = openDatabase(path);
    first
      .prepare(
        "INSERT INTO audit_log (at, actor, action, flag_name, environment_key, before, after) VALUES ('t', '{}', 'off', 'f', 'e', 1, 0)",
      )
      .run();
    first.close();
    expect(existsSync(path)).toBe(true);

    // Opening again runs the schema a second time, which must not touch existing rows.
    const second = openDatabase(path);
    expect(second.prepare('SELECT COUNT(*) AS n FROM audit_log').get()).toEqual({ n: 1 });
    second.close();
  });
});
