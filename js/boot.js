// Ручная тема и размер (настройки): применяем до отрисовки, чтобы не мигала не та тема.
// Отдельным файлом, а не в index.html: политика безопасности (CSP) запрещает встроенные скрипты.
try {
  var t = localStorage.getItem('msync-theme');
  var known = ['rose-dawn', 'tokyo-night', 'neon', 'neon-light', 'material', 'material-dark', 'apple', 'apple-dark', 'ocean'];
  if (known.indexOf(t) >= 0) document.documentElement.dataset.theme = t;
  else if (t) localStorage.removeItem('msync-theme'); // тема, которой больше нет (например, «Заливка», «Nord», «Тёмная»): как в системе
  var z = localStorage.getItem('msync-size');
  if (['s', 'l', 'xl'].indexOf(z) >= 0) document.documentElement.dataset.size = z;
  if (localStorage.getItem('msync-plates') === 'faces') document.documentElement.dataset.plates = 'faces';
} catch (e) { /* хранилища нет: тема по системе, размер M */ }
