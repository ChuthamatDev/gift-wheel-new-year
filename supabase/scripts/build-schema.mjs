#!/usr/bin/env node
/**
 * Deterministic SQL schema compiler.
 * Concatenates modular SQL files under `supabase/sql/` in strict PostgreSQL
 * dependency order into a single runnable `supabase/schema.sql` bundle.
 *
 * Usage:
 *   node supabase/scripts/build-schema.mjs          # Build supabase/schema.sql
 *   node supabase/scripts/build-schema.mjs --check  # Verify no drift (exit 1 if stale)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SUPABASE_DIR = path.resolve(__dirname, '..');
const SQL_ROOT = path.join(SUPABASE_DIR, 'sql');
const OUTPUT_FILE = path.join(SUPABASE_DIR, 'schema.sql');

/**
 * Explicit dependency order:
 * 1. Extensions & search_path
 * 2. Tables
 * 3. RLS policies & Realtime publication
 * 4. Functions (helpers -> auth -> admin RPCs -> public RPCs)
 * 5. Initial seeds & PostgREST schema cache reload
 */
const SQL_MODULES = [
  '01_extensions.sql',
  '02_tables/wheel_state.sql',
  '02_tables/admin_auth.sql',
  '03_policies/rls_policies.sql',
  '03_policies/realtime.sql',
  '04_functions/helpers.sql',
  '04_functions/admin_auth.sql',
  '04_functions/admin_participants.sql',
  '04_functions/admin_gift_draws.sql',
  '04_functions/admin_careers.sql',
  '04_functions/admin_prize.sql',
  '04_functions/public_wheel.sql',
  '05_seeds/initial_data.sql',
];

function collectAllSqlFiles(dir, baseDir = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectAllSqlFiles(fullPath, baseDir));
    } else if (entry.isFile() && entry.name.endsWith('.sql')) {
      results.push(path.relative(baseDir, fullPath).replaceAll('\\', '/'));
    }
  }
  return results;
}

function buildCompiledSchema() {
  // Guard: fail if there are untracked .sql files in supabase/sql/ not listed in SQL_MODULES
  const diskFiles = new Set(collectAllSqlFiles(SQL_ROOT));
  const declaredFiles = new Set(SQL_MODULES);

  const missingOnDisk = SQL_MODULES.filter((rel) => !diskFiles.has(rel));
  if (missingOnDisk.length > 0) {
    throw new Error(`Missing SQL module(s): ${missingOnDisk.join(', ')}`);
  }

  const undeclaredOnDisk = [...diskFiles].filter((rel) => !declaredFiles.has(rel));
  if (undeclaredOnDisk.length > 0) {
    throw new Error(
      `Found SQL file(s) not listed in SQL_MODULES: ${undeclaredOnDisk.join(', ')}\n` +
        'Add them to SQL_MODULES in supabase/scripts/build-schema.mjs in the proper dependency order.'
    );
  }

  const header = [
    '-- =====================================================================',
    '-- AUTO-GENERATED FILE — DO NOT EDIT DIRECTLY',
    '-- Source of truth: supabase/sql/** (modular PostgreSQL schema)',
    '-- Rebuild command: npm run db:build',
    '-- Verify drift:    npm run db:check',
    '-- =====================================================================',
  ].join('\n');

  const sections = SQL_MODULES.map((relPath) => {
    const absPath = path.join(SQL_ROOT, relPath);
    const content = fs
      .readFileSync(absPath, 'utf8')
      .replace(/\r\n/g, '\n')
      .trim();

    return `-- >>> Source: supabase/sql/${relPath}\n${content}`;
  });

  return `${header}\n\n${sections.join('\n\n')}\n`;
}

function main() {
  const isCheckMode = process.argv.includes('--check');
  const compiled = buildCompiledSchema();

  if (isCheckMode) {
    if (!fs.existsSync(OUTPUT_FILE)) {
      console.error('❌ supabase/schema.sql does not exist. Run: npm run db:build');
      process.exit(1);
    }
    const existing = fs.readFileSync(OUTPUT_FILE, 'utf8').replace(/\r\n/g, '\n');
    if (existing !== compiled) {
      console.error('❌ supabase/schema.sql is out of sync with supabase/sql/**. Run: npm run db:build');
      process.exit(1);
    }
    console.log(`✅ supabase/schema.sql is up to date (${SQL_MODULES.length} modules verified).`);
    return;
  }

  fs.writeFileSync(OUTPUT_FILE, compiled, 'utf8');
  console.log(
    `✅ Compiled ${SQL_MODULES.length} SQL modules -> supabase/schema.sql (${compiled.split('\n').length} lines)`
  );
}

try {
  main();
} catch (error) {
  console.error(`❌ db:build failed: ${error.message}`);
  process.exit(1);
}
