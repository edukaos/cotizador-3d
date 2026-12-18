(function () {
  var dock = document.getElementById('appDock');
  var settings = document.getElementById('quoteSettings');
  var mobile = window.matchMedia('(max-width: 959px)');

  function measureDock() {
    var height = dock.offsetHeight;
    if (height) {
      document.documentElement.style.setProperty('--dock-height', height + 'px');
    } else {
      document.documentElement.style.removeProperty('--dock-height');
    }
  }

  function selectLayout() {
    settings.open = !mobile.matches;
    measureDock();
  }

  selectLayout();
  mobile.addEventListener('change', selectLayout);
  if (window.ResizeObserver) new ResizeObserver(measureDock).observe(dock);
})();
