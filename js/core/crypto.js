import { MS } from './state.js';
// Сейф: PBKDF2-SHA256 → AES-256-GCM. Пароль живёт только в памяти, пока сейф открыт.

  const ITER = 600000;
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  const b64 = (u8) => {
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const unb64 = (s) => Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0));

  const keyCache = new Map();

  async function key(pass, salt, iter) {
    const id = salt + ':' + iter;
    if (!keyCache.has(id)) {
      const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
      const k = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: unb64(salt), iterations: iter, hash: 'SHA-256' },
        base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      keyCache.set(id, k);
    }
    return keyCache.get(id);
  }

  async function encrypt(pass, obj, salt) {
    salt = salt || b64(crypto.getRandomValues(new Uint8Array(16)));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const k = await key(pass, salt, ITER);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(obj)));
    return { v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, salt, iv: b64(iv), ct: b64(new Uint8Array(ct)) };
  }

  // Шифр из чужого источника (GitHub, файл копии) проверяем до расшифровки:
  // огромное число итераций подвесило бы вкладку, мусор в полях — сломал бы сейф.
  const B64 = /^[A-Za-z0-9+/]+={0,2}$/;
  function validBlob(b) {
    return !!b && typeof b === 'object' && b.v === 1 && b.kdf === 'PBKDF2-SHA256'
      && Number.isInteger(b.iter) && b.iter >= 100000 && b.iter <= 5000000
      && [b.salt, b.iv, b.ct].every((x) => typeof x === 'string' && B64.test(x))
      && unb64(b.iv).length === 12 && unb64(b.salt).length >= 16;
  }

  async function decrypt(pass, blob) {
    if (!validBlob(blob)) throw new Error('Повреждённый шифр сейфа');
    const k = await key(pass, blob.salt, blob.iter);
    try {
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(blob.iv) }, k, unb64(blob.ct));
      return JSON.parse(dec.decode(pt));
    } catch (e) {
      // Ключ от неверного пароля не должен остаться в кэше и подставиться при следующей попытке.
      keyCache.delete(blob.salt + ':' + blob.iter);
      throw e;
    }
  }

  MS.b64 = b64;
  MS.unb64 = unb64;
  MS.crypto = { encrypt, decrypt, validBlob };
  MS.vault = null; // { doc, pass, salt } пока открыт

  let chain = Promise.resolve();

  MS.vaultApi = {
    blob() { const b = MS.store.read(MS.store.LS.vault, null); return validBlob(b) ? b : null; },
    setBlob(b) { MS.store.write(MS.store.LS.vault, b); },
    exists() { return !!MS.vaultApi.blob(); },
    unlocked() { return !!MS.vault; },

    async create(pass) {
      const doc = MS.store.blankDoc(MS.VAULT, 'Сейф', MS.VAULT_COLOR, 999);
      const blob = await encrypt(pass, doc);
      MS.vaultApi.setBlob(blob);
      MS.vault = { doc, pass, salt: blob.salt };
      MS.store.save(MS.VAULT);
    },

    async unlock(pass) {
      await chain; // последняя запись перед блокировкой должна лечь раньше, чем мы прочитаем шифр
      const blob = MS.vaultApi.blob();
      if (!blob) throw new Error('Сейфа нет');
      const doc = await decrypt(pass, blob); // бросает ошибку при неверном пароле
      MS.store.migrate(doc);
      MS.vault = { doc, pass, salt: blob.salt };
    },

    // Сейф закрывается сразу, а последнее состояние дописывается в очередь записи из снимка.
    // Так правка, сделанная перед блокировкой, не потеряется, а после блокировки править уже нечего.
    lock() {
      const v = MS.vault;
      MS.vault = null;
      if (v) chain = chain.then(async () => MS.vaultApi.setBlob(await encrypt(v.pass, v.doc, v.salt)))
        .catch((e) => console.warn('Сейф не сохранён', e));
      chain = chain.then(() => { if (!MS.vault) keyCache.clear(); });
      return chain;
    },

    // Записи идут по очереди, чтобы более старая версия не легла поверх новой.
    persist() {
      chain = chain.then(async () => {
        if (!MS.vault) return;
        const blob = await encrypt(MS.vault.pass, MS.vault.doc, MS.vault.salt);
        if (MS.vault) MS.vaultApi.setBlob(blob);
      }).catch((e) => console.warn('Сейф не сохранён', e));
      return chain;
    },
  };

