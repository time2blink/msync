import { MS } from './state.js';
import './store.js';
// Общие спейсы (этап 12). Общий спейс — обычный спейс, но его файл лежит не в вашем репозитории данных,
// а в отдельном приватном репозитории (обычно в организации GitHub): spaces/<id>.json, там же history/<id>.json.
// Какие спейсы общие — записи type: 'source' в settings.json (на всех ваших устройствах одинаково):
// { id: 'src-<спейс>', space, repo }. Токен для чужого репозитория — только на устройстве: cfg.tokens[repo],
// без него — токен репозитория данных. Права и логин — cfg.srcState[repo]: { ro, login, checked, err }.
// Только чтение: у токена нет права записи. Тогда правки этого спейса не сохраняются, синхронизация только читает.

const S = () => MS.store;
const REPO = /^[\w.-]{1,100}\/[\w.-]{1,100}$/;
export const LOGIN = /^[\w-]{1,39}$/;
const sid = (spaceId) => 'src-' + spaceId;

export const cleanRepo = (s) => String(s || '').trim().replace(/^https:\/\/github\.com\//i, '').replace(/\.git$/, '').replace(/\/+$/, '');
export const validRepo = (r) => REPO.test(r);

// Привязки спейсов к репозиториям: Map(спейс → репозиторий). deleted: true — спейс отключили.
export function bindings(all = false) {
  const out = new Map();
  const st = S().settings();
  if (!st) return out;
  for (const it of Object.values(st.items)) {
    if (it.type !== 'source' || !S().ID.test(String(it.space)) || !validRepo(String(it.repo || ''))) continue;
    if (!it.deleted || all) out.set(it.space, it.repo);
  }
  return out;
}
export const repoOf = (spaceId) => bindings().get(spaceId) || '';
export const isShared = (spaceId) => !!repoOf(spaceId);
const states = () => (MS.cfg.srcState = MS.cfg.srcState || {});
export const stateOf = (repo) => states()[repo] || {};
export function setState(repo, patch) {
  states()[repo] = { ...stateOf(repo), ...patch };
  S().saveCfg();
}
export const tokenOf = (repo) => ((MS.cfg.tokens || {})[repo]) || (MS.cfg.gh && MS.cfg.gh.token) || '';
export const readonly = (spaceId) => { const r = repoOf(spaceId); return !!r && !!stateOf(r).ro; };
export const loginOf = (spaceId) => { const r = repoOf(spaceId); return (r && stateOf(r).login) || ''; };
// Источник для синхронизации: { repo, token, ro }.
export function src(repo) { return { repo, token: tokenOf(repo), ro: !!stateOf(repo).ro }; }
export const srcOf = (spaceId) => { const r = repoOf(spaceId); return r ? src(r) : null; };
// Репозитории и их спейсы: Map(репозиторий → [спейсы]).
export function byRepo() {
  const out = new Map();
  for (const [space, repo] of bindings()) out.set(repo, [...(out.get(repo) || []), space]);
  return out;
}

// Запрос к GitHub с токеном этого репозитория. 404 — null.
async function gh(url, token) {
  let res;
  try {
    res = await fetch(url, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28' } });
  } catch { throw new Error('Нет связи с GitHub'); }
  if (res.status === 404) return null;
  if (res.status === 401) throw new Error('GitHub не принял токен');
  if (!res.ok) throw new Error('GitHub ответил ошибкой ' + res.status);
  return res.json();
}
// Права на репозиторий и логин владельца токена. Ответ: { ro, login }.
export async function access(repo, token) {
  const info = await gh(`https://api.github.com/repos/${repo}`, token);
  if (!info) throw new Error('Репозиторий не найден или токен его не видит. Для репозитория организации нужен токен, выпущенный для этой организации.');
  let login = '';
  try { const u = await gh('https://api.github.com/user', token); login = u && LOGIN.test(String(u.login)) ? u.login : ''; } catch { /* логин не обязателен */ }
  return { ro: !(info.permissions && info.permissions.push), login };
}

// Проверка репозитория перед подключением: права, логин и спейсы в нём [{ id, name, color }].
export async function inspect(repo, token) {
  repo = cleanRepo(repo);
  if (!validRepo(repo)) throw new Error('Репозиторий — в виде организация/название');
  token = String(token || '').trim() || (MS.cfg.gh && MS.cfg.gh.token) || '';
  if (!token) throw new Error('Нужен токен GitHub с доступом к этому репозиторию');
  const a = await access(repo, token);
  const list = (await gh(`https://api.github.com/repos/${repo}/contents/spaces`, token)) || [];
  const spaces = [];
  for (const f of Array.isArray(list) ? list.slice(0, 30) : []) {
    const id = String(f.name || '').replace(/\.json$/, '');
    if (!S().ID.test(id) || !f.name.endsWith('.json')) continue;
    const r = await gh(`https://api.github.com/repos/${repo}/contents/spaces/${f.name}`, token);
    let d = null;
    try { d = r && r.content ? JSON.parse(new TextDecoder().decode(MS.unb64(r.content.replace(/\s/g, '')))) : null; } catch { d = null; }
    if (!d || d.id !== id || d.deleted) continue;
    spaces.push({ id, name: typeof d.name === 'string' && d.name ? d.name.slice(0, 80) : id, color: /^#[0-9a-f]{6}$/i.test(String(d.color)) ? d.color : MS.COLORS[0] });
  }
  return { repo, token, ...a, spaces };
}

function remember(repo, token, a) {
  const main = MS.cfg.gh && MS.cfg.gh.token;
  MS.cfg.tokens = MS.cfg.tokens || {};
  if (token && token !== main) MS.cfg.tokens[repo] = token; else delete MS.cfg.tokens[repo];
  setState(repo, { ro: a.ro, login: a.login, checked: Date.now(), err: '' });
}
const bind = (spaceId, repo) => S().put(S().settings(), { id: sid(spaceId), type: 'source', space: spaceId, repo });

// Подключить спейсы из репозитория (результат inspect). Локальный спейс с тем же id — отказ.
export function join(info, ids) {
  const take = info.spaces.filter((s) => ids.includes(s.id));
  for (const s of take) {
    if (MS.data.spaces[s.id] && !MS.data.spaces[s.id].deleted && !isShared(s.id)) throw new Error(`У вас уже есть свой спейс с id ${s.id}`);
  }
  remember(info.repo, info.token, info);
  for (const s of take) bind(s.id, info.repo);
  return take.length;
}

// Сделать свой спейс общим: он переезжает в репозиторий под новым id (id заготовок вроде work-1 есть у всех),
// старый спейс удаляется из вашего репозитория. Возвращает новый спейс.
export function share(info, spaceId) {
  if (info.ro) throw new Error('У токена нет права записи в этот репозиторий');
  const old = MS.data.spaces[spaceId];
  if (!old || old.deleted || isShared(spaceId)) throw new Error('Этот спейс нельзя сделать общим');
  remember(info.repo, info.token, info);
  const id = MS.uid();
  const doc = JSON.parse(JSON.stringify({ ...old, id }));
  delete doc.hist;
  bind(id, info.repo);
  MS.data.spaces[id] = doc;
  S().touchDoc(doc);
  S().removeSpace(spaceId);
  if (MS.cfg.space === spaceId) { MS.cfg.space = id; S().saveCfg(); }
  return doc;
}

// Отключить общий спейс на всех ваших устройствах. У остальных участников он остаётся как есть.
export function leave(spaceId) {
  const st = S().settings(), b = st.items[sid(spaceId)];
  if (!b) return;
  S().put(st, { ...b, deleted: true });
  drop(spaceId);
}
function drop(spaceId) {
  delete MS.data.spaces[spaceId];
  delete MS.meta.dirty[spaceId];
  for (const k of Object.keys(MS.meta.shas)) if (k.endsWith(`:spaces/${spaceId}.json`) || k.endsWith(`:history/${spaceId}.json`)) delete MS.meta.shas[k];
  S().saveData();
  S().saveMeta();
  if (MS.cfg.space === spaceId) { MS.cfg.space = (S().spaces()[0] || { id: MS.VAULT }).id; S().saveCfg(); }
}
// Отключённые на другом устройстве спейсы убираем и здесь. Ответ — что-то убрали.
export function dropLeft() {
  const live = bindings();
  let n = 0;
  for (const [space] of bindings(true)) {
    if (!live.has(space) && MS.data.spaces[space]) { drop(space); n++; }
  }
  return n > 0;
}

// Спейс только для чтения: чистая копия, как пришла с GitHub. Интерфейс часто меняет запись в памяти до сохранения
// (отметка задачи, имя спейса); когда сохранение не пропущено, спейс возвращается к этой копии.
const pristine = new Map();
export function keep(spaceId) { const d = MS.data.spaces[spaceId]; if (d && readonly(spaceId)) pristine.set(spaceId, JSON.stringify(d)); }
export function keepAll() { for (const [space] of bindings()) keep(space); }
function revert(doc) {
  const r = repoOf(doc.id);
  delete MS.meta.shas[r + ':spaces/' + doc.id + '.json']; // следующая синхронизация перечитает файл
  const snap = pristine.get(doc.id);
  if (snap && MS.data.spaces[doc.id]) MS.data.spaces[doc.id] = JSON.parse(snap);
  if (MS.sync && MS.sync.schedule) MS.sync.schedule();
}

// Правка общего спейса: только чтение — отказ; иначе запись помечается логином автора (au).
MS.guard = (doc, item) => {
  if (!doc || !isShared(doc.id)) return true;
  if (readonly(doc.id)) { revert(doc); if (MS.onReadonly) MS.onReadonly(doc); return false; }
  const login = loginOf(doc.id);
  if (item && login) item.au = login;
  return true;
};

export const shared = { cleanRepo, validRepo, bindings, repoOf, isShared, stateOf, setState, tokenOf, readonly, loginOf, src, srcOf, byRepo, access, inspect, join, share, leave, dropLeft, keep, keepAll };
MS.shared = shared;
