/*
 * Android 响应式布局状态。
 * 手机、竖屏平板与矮屏/横屏设备使用紧凑布局；宽屏平板与横屏大屏沿用桌面式布局。
 * 在 CSS 加载前执行，避免首帧使用错误布局；旋转、分屏和软键盘变化时同步更新。
 */
(function () {
  var root = document.documentElement;

  function syncLayoutClass() {
    var width = window.innerWidth || root.clientWidth || 0;
    var height = window.innerHeight || root.clientHeight || 0;
    if (!width || !height) return;
    var landscape = width > height;
    var compact = width <= 960 || (landscape && height <= 540);
    root.classList.toggle('wf-compact', compact);
    root.classList.toggle('wf-compact-landscape', compact && landscape);
  }

  syncLayoutClass();
  window.addEventListener('resize', syncLayoutClass, { passive: true });
  window.addEventListener('orientationchange', function () {
    window.setTimeout(syncLayoutClass, 80);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncLayoutClass, { passive: true });
  }
})();
