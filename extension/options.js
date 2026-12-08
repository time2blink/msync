// Настройки расширения: репозиторий данных и токен, с проверкой доступа.
import { loadCfg, saveCfg, check } from './gh.js';

const form = document.querySelector('#form'), status = document.querySelector('#status');
loadCfg().then((c) => { form.elements.repo.value = c.repo; form.elements.token.value = c.token; });

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const c = { repo: form.elements.repo.value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/+$/, ''), token: form.elements.token.value.trim() };
  if (!/^[\w.-]+\/[\w.-]+$/.test(c.repo)) { status.textContent = 'Репозиторий — в виде логин/название'; return; }
  const go = document.querySelector('#go');
  go.disabled = true;
  status.textContent = 'Проверяю доступ…';
  try {
    await check(c);
    await saveCfg(c);
    form.elements.repo.value = c.repo;
    status.textContent = 'Готово: репозиторий доступен. Можно сохранять.';
  } catch (err) {
    status.textContent = err.message || 'Не удалось проверить';
  } finally { go.disabled = false; }
});
