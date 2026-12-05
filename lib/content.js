'use strict';
/* Content operations shared by the admin API, the AI/MCP layer and the approval queue (one implementation, one set of rules).
   Every write ends with cache.purge(): that is what makes changes appear on the public site immediately. */
const S = require('./schema'),
  db = require('./db'),
  cache = require('./cache'),
  { fail } = require('./http'),
  { clean } = require('./validate');
const COLS = Object.keys(S.collections);
const now = () => new Date().toISOString();
const rid = (p) => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const byDate = (a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
const byOrder = (a, b) => (a.order || 0) - (b.order || 0);
const isPublic = (name) =>
  name !== 'suggestions'; /* the inbox is admin-only: no reason to purge the public cache */
function def(name) {
  if (!COLS.includes(name)) throw fail(404, 'unknown_collection', 'Unknown collection');
  return S.collections[name];
}
async function list(name) {
  def(name);
  const a = await db.list(name);
  return a.sort(name === 'courses' || name === 'groups' ? byOrder : byDate);
}
async function get(name, id) {
  def(name);
  const it = await db.get(name, id);
  if (!it) throw fail(404, 'not_found', 'Item not found');
  return it;
}
async function create(name, input) {
  const d = def(name);
  if (d.noCreate) throw fail(405, 'not_allowed', 'Cannot create this item type here');
  const item = Object.assign(
    { id: rid(d.prefix), createdAt: now(), updatedAt: now() },
    clean(d.fields, input),
  );
  await db.put(name, item);
  if (isPublic(name)) await cache.purge();
  return item;
}
async function update(name, id, input) {
  const d = def(name),
    cur = await get(name, id);
  const item = Object.assign(
    {},
    cur,
    clean(
      d.fields.filter((f) => !f.readonly),
      input,
      { partial: true },
    ),
    { updatedAt: now() },
  );
  await db.put(name, item);
  if (isPublic(name)) await cache.purge();
  return item;
}
async function remove(name, id) {
  def(name);
  if (!(await db.del(name, id))) throw fail(404, 'not_found', 'Item not found');
  if (isPublic(name)) await cache.purge();
  return { ok: true };
}
function defaults(k) {
  const d = {};
  S.settings[k].fields.forEach((f) => {
    d[f.k] = f.def !== undefined ? f.def : f.type === 'bool' ? false : '';
  });
  return d;
}
function withDefaults(s) {
  s = s || {};
  const out = {};
  for (const k of Object.keys(S.settings)) out[k] = Object.assign(defaults(k), s[k] || {});
  return out;
}
async function getSettings() {
  return withDefaults(await db.getSettings());
}
async function saveSettings(patch) {
  const cur = await getSettings();
  for (const k of Object.keys(S.settings))
    if (patch[k])
      cur[k] = Object.assign(cur[k], clean(S.settings[k].fields, patch[k], { partial: true }));
  await db.setSettings(cur);
  await cache.purge();
  return cur;
}
module.exports = {
  COLS,
  def,
  list,
  get,
  create,
  update,
  remove,
  getSettings,
  saveSettings,
  withDefaults,
  byDate,
  byOrder,
  now,
  rid,
};
