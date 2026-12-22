(function () {
  var root = document.documentElement, KEY = 'valcore-theme-v2';
  function apply(t) {
    root.setAttribute('data-theme', t);
    document.querySelectorAll('.theme-switch').forEach(function (b) { b.setAttribute('aria-checked', String(t === 'dark')); });
  }
  function init() {
    apply(root.getAttribute('data-theme') || 'light');
    document.querySelectorAll('.theme-switch').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        try { localStorage.setItem(KEY, t); } catch (e) {}
        apply(t);
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
