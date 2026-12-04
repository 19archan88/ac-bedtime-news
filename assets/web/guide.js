/* Guide-only presentation. No network, telemetry, storage or family data. */
(() => {
  'use strict';
  const config = JSON.parse(document.getElementById('guide-settings').textContent);
  const text = new TextDecoder('utf-8').decode(Uint8Array.from(atob(config.markdownBase64), c => c.charCodeAt(0))).replace(/^\uFEFF/, '');
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const renderer = new marked.Renderer();
  renderer.html = ({text}) => escape(text);
  renderer.image = ({text}) => `[图像：${escape(text || '未命名')}]`;
  const local = {'flow-card.md':'flow-card.html', 'parent-handbook.md':'parent-handbook.html'};
  renderer.link = function({href, tokens}) {
    const label = this.parser.parseInline(tokens);
    if (Object.hasOwn(local, href)) return `<a href="${local[href]}">${label}</a>`;
    try {
      if (['https:','http:'].includes(new URL(href).protocol)) return `<a href="${escape(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    } catch (_) {}
    return label;
  };
  const holder = document.createElement('div');
  holder.innerHTML = marked.parse(text, {renderer, gfm:true});
  if (holder.firstElementChild?.tagName === 'H1') holder.firstElementChild.remove();
  const content = document.getElementById('content');
  const nav = document.getElementById('toc');
  let target = content;
  let count = 0;
  for (const node of [...holder.childNodes]) {
    if (node.nodeType === 1 && node.tagName === 'H2') {
      target = document.createElement('section');
      target.id = `chapter-${++count}`;
      const link = document.createElement('a');
      link.href = '#' + target.id;
      link.textContent = node.textContent;
      nav.append(link);
      content.append(target);
    }
    target.append(node);
  }
  const contents = document.getElementById('contents');
  const wide = matchMedia('(min-width:1100px)');
  contents.open = wide.matches;
  wide.addEventListener('change', () => { contents.open = wide.matches; });
  document.getElementById('print-guide').addEventListener('click', () => window.print());
  document.documentElement.dataset.guideReady = 'true';
})();
