import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

// Exercise the real notebook storage with isolated dummy learners and in-memory SQL.
const sqlite = new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('../drizzle/0002_rich_onslaught.sql', import.meta.url), 'utf8').split('--> statement-breakpoint').filter((s) => s.includes('notebook_items')).join(';'));
globalThis.__alfredNotebookDB = { prepare(sql) { return { bind(...args) { return {
  async first() { return sqlite.prepare(sql).get(...args) ?? null; },
  async all() { return { results: sqlite.prepare(sql).all(...args) }; },
  async run() { return { meta: { changes: sqlite.prepare(sql).run(...args).changes } }; },
}; } }; } };
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === 'cloudflare:workers') return { url: 'data:text/javascript,export const env = {DB:globalThis.__alfredNotebookDB}', shortCircuit: true };
  return nextResolve(specifier, context);
} });
const { saveMistake, listNotebook, resolveEntry, markUnderstood, updateEntry, VERIFIED_STATUS, SELF_MARKED_STATUS } = await import('../lib/server/notebook.ts');
const gap = { material: 'notes.md', topic: 'Zero-product rule', level: 'school', question: '', explanation: 'I divided both sides by x so x is 3', claim: 'Dividing by x is always fine', correction: 'Dividing by x loses x = 0; factorise instead.', evidence: [{ location: 'Section 3', quote: 'Dividing by x is only allowed when x ≠ 0' }] };

test('a learner only sees, resolves and deletes their own mistakes', async () => {
  try {
    const id = await saveMistake('dummy-alice', gap);
    assert.equal((await listNotebook('dummy-alice')).length, 1);
    assert.equal((await listNotebook('dummy-bob')).length, 0);
    await assert.rejects(resolveEntry('dummy-bob', id), { status: 404 });
    await assert.rejects(updateEntry('dummy-bob', id, () => null), { status: 404 });
    assert.equal((await listNotebook('dummy-alice'))[0].resolved, undefined);
    // The same gap on the same topic is stored once.
    assert.equal(await saveMistake('dummy-alice', gap), id);
    assert.equal((await listNotebook('dummy-alice')).length, 1);
    // Marking it yourself is not the same as a verified retest.
    await markUnderstood('dummy-alice', id);
    let [entry] = await listNotebook('dummy-alice');
    assert.equal(entry.resolvedBy, 'self');
    assert.equal(entry.status, SELF_MARKED_STATUS);
    await resolveEntry('dummy-alice', id);
    [entry] = await listNotebook('dummy-alice');
    assert.equal(entry.resolved, true);
    assert.equal(entry.resolvedBy, 'retest');
    assert.equal(entry.status, VERIFIED_STATUS);
    assert.equal(entry.sources[0].title, 'notes.md · Section 3');
    await updateEntry('dummy-alice', id, () => null);
    assert.equal((await listNotebook('dummy-alice')).length, 0);
  } finally { sqlite.close(); delete globalThis.__alfredNotebookDB; }
});
