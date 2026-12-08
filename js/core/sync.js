import { MS } from './state.js';
import './store.js'; // порядок важен: sync читает MS.store при загрузке
import './history.js';
// Синхронизация с приватным репозиторием GitHub: по файлу на спейс, общий settings.json и зашифрованный vault.json.

  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const { merge, canon } = MS.store;

  // vaultConflict: на GitHub лежит сейф, зашифрованный другим паролем (сейфы создали на двух устройствах).
  const state = { status: 'off', error: '', at: 0, busy: false, again: false, vaultConflict: false };
  let backoffMs = 0; // сколько ждём перед повтором, если GitHub просит подождать

  function configured() {
    const c = MS.cfg.gh;
    return !!(c && c.repo && c.token && c.repo.includes('/'));
  }

  // Запрос к репозиторию данных. sub — путь после /repos/<репозиторий>/ (пустой — сам репозиторий).
  // src — другой репозиторий ({ repo, token }: общий спейс, этап 12); без него — репозиторий данных.
  async function req(sub, opts = {}, accept = 'application/vnd.github+json', src) {
    const c = src || MS.cfg.gh;
    const res = await fetch(`https://api.github.com/repos/${c.repo}${sub ? '/' + sub : ''}`, {
      cache: 'no-store',
      ...opts,
      headers: {
        Accept: accept,
        Authorization: 'Bearer ' + c.token,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      const e = new Error(
        res.status === 401 ? 'GitHub не принял токен. Проверьте его в настройках.'
          : res.status === 403 ? 'У токена нет доступа к репозиторию (нужно право Contents: Read and write).'
            : 'GitHub ответил ошибкой ' + res.status);
      e.status = res.status;
      // Временные ограничения GitHub: лимит запросов, перегрузка сервера. Такие ошибки повторяем позже.
      e.transient = res.status === 429 || res.status >= 500
        || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0');
      e.retryAfter = Number(res.headers.get('retry-after')) || 0;
      throw e;
    }
    return res.json();
  }
  const api = (path, opts = {}, accept, src) => req('contents/' + path, opts, accept, src);

  // Содержимое файла в base64 и его sha. Обычный ответ GitHub несёт содержимое только у файлов до 1 МБ:
  // на файл крупнее он отвечает ошибкой, и раньше это останавливало синхронизацию всех спейсов.
  // Поэтому просим ответ «object»: у большого файла он приходит без содержимого (encoding: none),
  // и тогда берём содержимое через Git Blobs API — там до 100 МБ.
  async function readContent(path, src) {
    const r = await api(path, {}, 'application/vnd.github.object+json', src);
    if (!r || Array.isArray(r) || r.type === 'dir' || typeof r.sha !== 'string') return null;
    let content = r.content;
    if (!content && r.encoding === 'none') {
      const blob = await req('git/blobs/' + r.sha, {}, undefined, src);
      content = blob && blob.encoding === 'base64' ? blob.content : '';
    }
    return content ? { content, sha: r.sha } : null;
  }

  async function getFile(path, src) {
    const r = await readContent(path, src);
    return r ? { json: JSON.parse(dec.decode(MS.unb64(r.content))), sha: r.sha } : null;
  }

  async function putFile(path, obj, sha, src) {
    const body = { message: 'MSync: ' + path, content: MS.b64(enc.encode(JSON.stringify(obj, null, 2) + '\n')) };
    if (sha) body.sha = sha;
    const r = await api(path, { method: 'PUT', body: JSON.stringify(body) }, undefined, src);
    return r && r.content ? r.content.sha : null;
  }

  // Документ в формате спейса (спейс или общий файл настроек): слить с GitHub и записать обратно.
  // listedSha: sha из списка папки; null — файла на GitHub нет; undefined — неизвестно, читаем сам файл.
  // src — репозиторий общего спейса (этап 12): sha запоминаем под ключом «репозиторий:путь».
  async function syncDoc(id, path, listedSha, getLocal, setLocal, src) {
    const key = src ? src.repo + ':' + path : path;
    const dirtyBefore = MS.meta.dirty[id] || 0;
    if (listedSha && listedSha === MS.meta.shas[key] && !dirtyBefore) return false;
    const remote = listedSha !== null ? await getFile(path, src) : null;
    if (remote && remote.sha === MS.meta.shas[key] && !dirtyBefore) return false;
    if (remote) {
      MS.store.checkFormat(remote.json); // файл новой версии не перезаписываем
      MS.store.sanitize(remote.json, id); // id, даты и цвет из файла попадают в страницу
    }
    // Только чтение: берём файл как есть и ничего не пишем.
    if (src && src.ro) {
      if (!remote) return false;
      const was = getLocal();
      setLocal(remote.json);
      delete MS.meta.dirty[id];
      MS.meta.shas[key] = remote.sha;
      MS.shared.keep(id);
      return !was || canon(was) !== canon(remote.json);
    }
    const local = getLocal();
    // Нетронутые настройки не отправляем: иначе каждое новое устройство делало бы пустой коммит.
    if (!remote && id === MS.SETTINGS && local && !local.updatedAt && !Object.keys(local.items).length) return false;
    const merged = merge(local, remote && remote.json);
    let sha = remote ? remote.sha : null;
    if (!remote || canon(merged) !== canon(remote.json)) sha = await putFile(path, merged, sha, src);
    const changed = !local || canon(merged) !== canon(local);
    // Если за время запроса пользователь что-то поменял, не затираем его правку.
    if ((MS.meta.dirty[id] || 0) === dirtyBefore) {
      setLocal(merged);
      delete MS.meta.dirty[id];
    } else {
      setLocal(merge(getLocal(), merged));
    }
    MS.meta.shas[key] = sha;
    return changed;
  }

  const syncSpace = (id, listedSha) => syncDoc(id, `spaces/${id}.json`, listedSha || null,
    () => MS.data.spaces[id], (d) => { MS.data.spaces[id] = d; });
  // Общие настройки (шаблоны и др.): settings.json в корне репозитория, на всех устройствах одинаковые.
  const syncSettings = () => syncDoc(MS.SETTINGS, 'settings.json', undefined,
    () => MS.data.settings, (d) => { MS.data.settings = d; });

  async function syncVault() {
    const path = 'vault.json';
    const remote = await getFile(path);
    const localBlob = MS.vaultApi.blob();
    if (remote && !MS.crypto.validBlob(remote.json)) {
      // Повреждённый vault.json не берём. Если здесь есть свой сейф, предложим записать его поверх.
      if (localBlob && MS.vault) state.vaultConflict = true;
      return false;
    }
    if (!localBlob) {
      if (remote) { MS.vaultApi.setBlob(remote.json); return true; }
      return false;
    }
    if (!MS.vault) return false; // заблокирован: расшифровать нечем, ждём открытия
    const dirtyBefore = MS.meta.dirty[MS.VAULT] || 0;
    if (remote && remote.sha === MS.meta.shas[path] && !dirtyBefore) return false;
    let remoteDoc = null;
    if (remote) {
      try { remoteDoc = await MS.crypto.decrypt(MS.vault.pass, remote.json); }
      catch {
        // Не ломаем всю синхронизацию: спейсы и история идут дальше, а сейф ждёт решения в интерфейсе.
        state.vaultConflict = true;
        return false;
      }
      if (!MS.vault) return false; // заблокировали, пока расшифровывали
      MS.store.checkFormat(remoteDoc);
      MS.store.sanitize(remoteDoc, MS.VAULT);
    }
    state.vaultConflict = false;
    const merged = merge(MS.vault.doc, remoteDoc);
    const changed = canon(merged) !== canon(MS.vault.doc);
    let sha = remote ? remote.sha : null;
    if (!remote || canon(merged) !== canon(remoteDoc)) {
      if (remote) MS.vault.salt = remote.json.salt;
      const blob = await MS.crypto.encrypt(MS.vault.pass, merged, MS.vault.salt);
      sha = await putFile(path, blob, sha);
    }
    if (!MS.vault) return false;
    if ((MS.meta.dirty[MS.VAULT] || 0) === dirtyBefore) {
      MS.vault.doc = merged;
      delete MS.meta.dirty[MS.VAULT];
    } else {
      MS.vault.doc = merge(MS.vault.doc, merged);
    }
    MS.meta.shas[path] = sha;
    await MS.vaultApi.persist();
    return changed;
  }

  // Выход из конфликта сейфов. otherPass — пароль сейфа с GitHub: его записи вливаются в этот сейф,
  // и на GitHub уходит общий сейф под паролем этого устройства. Без otherPass GitHub перезаписывается этим сейфом.
  async function resolveVault(otherPass) {
    if (!MS.vault) throw new Error('Сначала откройте сейф');
    const path = 'vault.json';
    const remote = await getFile(path);
    let doc = MS.vault.doc;
    if (remote && otherPass) {
      let other;
      try { other = await MS.crypto.decrypt(otherPass, remote.json); } catch { throw new Error('Этот пароль не подходит к сейфу на GitHub'); }
      MS.store.checkFormat(other);
      MS.store.sanitize(other, MS.VAULT);
      if (!MS.vault) throw new Error('Сейф заблокирован');
      doc = merge(MS.vault.doc, other);
    }
    const blob = await MS.crypto.encrypt(MS.vault.pass, doc, MS.vault.salt);
    MS.meta.shas[path] = await putFile(path, blob, remote ? remote.sha : null);
    if (MS.vault) MS.vault.doc = doc;
    state.vaultConflict = false;
    await MS.vaultApi.persist();
    MS.store.saveMeta();
    notify(true);
  }

  // Двоичные файлы (картинки) в приватном репозитории: байты туда и обратно, в base64.
  // src — репозиторий общего спейса (этап 12), без него — репозиторий данных.
  async function putBinary(path, bytes, src) {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    const existing = await api(path, {}, undefined, src);
    const body = { message: 'MSync: ' + path, content: btoa(bin) };
    if (existing && existing.sha) body.sha = existing.sha;
    await api(path, { method: 'PUT', body: JSON.stringify(body) }, undefined, src);
    return true;
  }
  async function getBinary(path, src) {
    const r = await readContent(path, src);
    return r ? MS.unb64(r.content) : null;
  }
  // Удалить файл (этап 10, файлы у записей). sha берём ответом «object»: он приходит и у файлов больше 1 МБ.
  async function delBinary(path, src) {
    const r = await api(path, {}, 'application/vnd.github.object+json', src);
    if (!r || typeof r.sha !== 'string') return false;
    await api(path, { method: 'DELETE', body: JSON.stringify({ message: 'MSync: удалить ' + path, sha: r.sha }) }, undefined, src);
    return true;
  }
  // Файлы папки: [{ key: 'папка/имя', size }]. Нет папки — пустой список.
  async function listDir(dir) {
    const list = await api(dir);
    return Array.isArray(list) ? list.filter((f) => f.type === 'file').map((f) => ({ key: dir + '/' + f.name, size: f.size || 0 })) : [];
  }

  // История спейса: файл history/<спейс>.json. Сейф пока хранит историю только на этом компьютере.
  async function syncHistory(id, src) {
    const path = `history/${id}.json`;
    const remote = await getFile(path, src);
    MS.history.mergeSpace(id, remote && remote.json);
    if (src && src.ro) return;
    const body = MS.history.exportSpace(id);
    if (!remote || canon(body) !== canon(remote.json)) await putFile(path, body, remote ? remote.sha : null, src);
  }

  // Общие спейсы одного репозитория (этап 12). Права и логин проверяем раз в 10 минут.
  // inRepo — спейсы, у которых файл уже есть в общем репозитории: их копию в репозитории данных можно удалить.
  async function syncSource(repo, ids, inRepo) {
    const src = MS.shared.src(repo);
    if (!src.token) throw new Error('Нет токена: укажите его в настройках, раздел «Общие спейсы»');
    const st = MS.shared.stateOf(repo);
    if (!st.checked || Date.now() - st.checked > 600000 || st.err) {
      const a = await MS.shared.access(repo, src.token);
      MS.shared.setState(repo, { ro: a.ro, login: a.login || st.login || '', checked: Date.now(), err: '' });
      src.ro = a.ro;
    }
    const list = (await api('spaces', {}, undefined, src)) || [];
    const shas = {};
    if (Array.isArray(list)) for (const f of list) { const id = f.name.endsWith('.json') ? f.name.slice(0, -5) : ''; if (MS.store.ID.test(id)) shas[id] = f.sha; }
    let changed = false;
    for (const id of ids) {
      if (await syncDoc(id, `spaces/${id}.json`, shas[id] || null, () => MS.data.spaces[id], (d) => { MS.data.spaces[id] = d; }, src)) changed = true;
      if (MS.meta.shas[repo + ':spaces/' + id + '.json']) inRepo.add(id);
      if (MS.data.spaces[id] && !MS.data.spaces[id].deleted) await syncHistory(id, src);
    }
    return changed;
  }

  // Входящие (этап 11): файлы inbox/*.json от расширения браузера. Запись создаётся с постоянным id
  // (два устройства, забравшие один файл, создадут одну запись), файл удаляется. Файл чужого формата
  // тоже удаляется, чтобы не разбирать его при каждой синхронизации.
  async function pullInbox() {
    if (!MS.inbox) return 0;
    let list;
    try { list = await api('inbox'); } catch (e) { if (e.transient) throw e; return 0; }
    if (!Array.isArray(list)) return 0;
    let n = 0;
    const files = list.filter((f) => f.type === 'file' && /^[\w.-]{1,100}\.json$/.test(f.name)).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 50);
    for (const f of files) {
      let entry = null;
      try { const r = await getFile('inbox/' + f.name); entry = r && r.json; } catch (e) { if (e.transient) throw e; }
      const res = MS.inbox.apply(entry, MS.inbox.idOf(f.name));
      if (res.item) n++;
      if (res.error === 'Нет спейса для входящих') continue; // заберём, когда появится спейс
      try {
        await api('inbox/' + f.name, { method: 'DELETE', body: JSON.stringify({ message: 'MSync: забрано из входящих', sha: f.sha }) });
      } catch (e) { if (e.transient) throw e; /* другое устройство успело раньше */ }
    }
    return n;
  }

  async function run() {
    const got = await pullInbox();
    if (got) state.inbox = (state.inbox || 0) + got;
    const listing = (await api('spaces')) || [];
    const remoteShas = {};
    if (Array.isArray(listing)) {
      for (const f of listing) {
        const id = f.name.endsWith('.json') ? f.name.slice(0, -5) : '';
        if (MS.store.ID.test(id)) remoteShas[id] = f.sha; // имя файла становится id спейса
      }
    }
    let changed = got > 0;
    // Настройки — первыми: в них список общих спейсов, а их нельзя писать в репозиторий данных.
    if (await syncSettings()) changed = true;
    const bound = MS.shared ? MS.shared.bindings() : new Map();
    if (MS.shared && MS.shared.dropLeft()) changed = true;
    const inRepo = new Set();
    if (MS.shared) {
      for (const [repo, ids] of MS.shared.byRepo()) {
        try { if (await syncSource(repo, ids, inRepo)) changed = true; }
        catch (e) { if (e.transient) throw e; MS.shared.setState(repo, { err: e.message || 'Ошибка' }); }
      }
    }
    for (const id of new Set([...Object.keys(MS.data.spaces), ...Object.keys(remoteShas)])) {
      if (bound.has(id)) {
        // Спейс стал общим: копию в репозитории данных удаляем, когда он уже лежит в общем репозитории.
        if (remoteShas[id] && inRepo.has(id)) {
          try { await api(`spaces/${id}.json`, { method: 'DELETE', body: JSON.stringify({ message: 'MSync: спейс стал общим', sha: remoteShas[id] }) }); } catch (e) { if (e.transient) throw e; }
          delete MS.meta.shas[`spaces/${id}.json`];
        }
        continue;
      }
      if (await syncSpace(id, remoteShas[id])) changed = true;
    }
    if (await syncVault()) changed = true;
    for (const id of Object.keys(MS.data.spaces)) {
      if (!MS.data.spaces[id].deleted && !bound.has(id)) await syncHistory(id);
    }
    MS.store.saveData();
    MS.store.saveMeta();
    return changed;
  }

  let lastRun = 0; // когда последний раз реально синхронизировались
  async function now() {
    if (!configured()) { state.status = 'off'; notify(false); return; }
    if (state.busy) { state.again = true; return; }
    state.busy = true;
    lastRun = Date.now();
    state.status = 'syncing';
    notify(false);
    let changed = false;
    try {
      try { changed = await run(); }
      catch (e) {
        // 409/422: файл успели изменить с другого компьютера. Один повтор с новыми версиями.
        if (e.status === 409 || e.status === 422) changed = await run();
        else throw e;
      }
      state.status = 'ok';
      state.error = '';
      backoffMs = 0;
      state.at = Date.now();
    } catch (e) {
      MS.store.saveData();
      MS.store.saveMeta();
      if (e.transient) {
        // Не сдаёмся и не пугаем пользователя: ждём всё дольше, до 30 минут.
        const wait = Math.max(e.retryAfter * 1000, backoffMs || 60000);
        backoffMs = Math.min(wait * 2, 30 * 60000);
        state.status = 'wait';
        state.error = `GitHub просит подождать. Повторю через ${Math.round(wait / 60000) || 1} мин.`;
        clearTimeout(timer);
        timer = setTimeout(now, wait);
      } else {
        state.status = 'error';
        state.error = e.message || 'Нет связи с GitHub';
      }
    }
    state.busy = false;
    notify(changed);
    if (state.again) { state.again = false; now(); }
  }

  function notify(changed) { if (MS.onSync) MS.onSync(changed); }

  let timer = 0;
  // Не чаще раза в минуту. Иначе каждая пауза при наборе давала бы отдельный коммит в репозиторий с данными.
  const MIN_GAP_MS = 60000;
  function schedule() {
    if (!configured()) return;
    clearTimeout(timer);
    const wait = Math.max(4000, lastRun + MIN_GAP_MS - Date.now());
    timer = setTimeout(now, wait);
  }

  // Размеры файлов данных на GitHub (Настройки → «Место»): корень, спейсы, история; и весь репозиторий
  // вместе с историей коммитов (GitHub считает его в килобайтах).
  async function sizes() {
    const files = [];
    for (const dir of ['', 'spaces', 'history']) {
      const list = await api(dir);
      if (!Array.isArray(list)) continue;
      for (const f of list) if (f.type === 'file') files.push({ path: (dir ? dir + '/' : '') + f.name, size: f.size || 0 });
    }
    const repo = await req('');
    return { files: files.sort((a, b) => b.size - a.size), repoKb: repo && Number.isFinite(repo.size) ? repo.size : null };
  }

  MS.sync = { state, configured, now, schedule, putBinary, getBinary, delBinary, listDir, resolveVault, sizes };

