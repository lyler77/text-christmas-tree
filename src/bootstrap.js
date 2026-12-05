const reportBootFailure = (error) => {
  if (document.querySelector('#boot-error')) return;
  console.error('[Wishing Tree] application runtime failure:', error);

  const notice = document.createElement('div');
  notice.id = 'boot-error';
  notice.setAttribute('role', 'alert');
  notice.textContent = '场景暂时无法正常运行。请刷新页面重试；如果问题持续，请反馈此提示。';
  Object.assign(notice.style, {
    position: 'fixed',
    zIndex: '9999',
    left: '50%',
    bottom: '24px',
    transform: 'translateX(-50%)',
    width: 'min(560px, calc(100vw - 32px))',
    padding: '14px 18px',
    border: '1px solid rgba(241,231,210,.28)',
    borderRadius: '12px',
    color: '#f1e7d2',
    background: 'rgba(14,25,31,.96)',
    boxShadow: '0 12px 36px rgba(0,0,0,.28)',
    font: '13px/1.6 system-ui, sans-serif',
    textAlign: 'center'
  });
  document.body.append(notice);

  // Keep the basic create panel reachable if main.js failed before binding UI events.
  const createButton = document.querySelector('#create-tree-button');
  const createPanel = document.querySelector('#create-panel');
  if (createButton && createPanel) {
    createButton.addEventListener('click', () => {
      createPanel.hidden = false;
    }, { once: true });
  }
};

window.addEventListener('error', (event) => {
  if (event.error) reportBootFailure(event.error);
}, true);

window.addEventListener('unhandledrejection', (event) => {
  reportBootFailure(event.reason || new Error('Unhandled promise rejection'));
});

document.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  reportBootFailure(new Error('WebGL context lost'));
}, true);

import('./main.js').catch(reportBootFailure);
