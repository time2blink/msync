// Ручная тема и размер (настройки): применяем до отрисовки, чтобы не мигала не та тема.
// Отдельным файлом, а не в index.html: политика безопасности (CSP) запрещает встроенные скрипты.
try {
  var t = localStorage.getItem('msync-theme');
  var known = ['light', 'dark', 'rose-dawn', 'rose-pine', 'nord', 'dracula', 'tokyo-night', 'neon', 'neon-hud', 'neon-light', 'neon-hud-light', 'material', 'material-dark', 'apple', 'apple-dark'];
  if (known.indexOf(t) >= 0) document.documentElement.dataset.theme = t;
  else if (t) localStorage.removeItem('msync-theme'); // тема, которой больше нет (например, «Заливка»): как в системе
  var z = localStorage.getItem('msync-size');
  if (['s', 'l', 'xl'].indexOf(z) >= 0) document.documentElement.dataset.size = z;
} catch (e) { /* хранилища нет: тема по системе, размер M */ }
