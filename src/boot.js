// Runs before first paint (classic script) so the saved theme applies without a flash.
(function () {
  var mode = 'dark';
  try {
    var saved = localStorage.getItem('zi.theme');
    if (saved === 'light' || saved === 'dark') mode = saved;
  } catch (e) { /* ignore */ }
  document.documentElement.setAttribute('data-theme', mode);
})();
