/* Guide composition on the existing report presentation and export layer. */
(() => {
  'use strict';
  const config = JSON.parse(document.getElementById('report-settings').textContent);
  if (!config.guideName) return;
  const label = config.guideName === 'flow-card' ? '流程卡' : '家长使用手册';
  document.getElementById('report-id').textContent = label;
  document.getElementById('audience-note').textContent = '需要时随手查阅，不必先读完';
  document.getElementById('audience-badge').textContent = '家长阅读 · 随手指南';
  document.getElementById('footer-version').textContent = label + ' · ' + config.guideVersion;
  const switcher = document.createElement('div');
  switcher.className = 'guide-switch';
  for (const [href, text] of [['flow-card.html','查看流程卡'],['parent-handbook.html','查看家长使用手册']]) {
    const a = document.createElement('a');
    a.href = href; a.textContent = text + ' ↗'; switcher.append(a);
  }
  document.querySelector('.side-note').append(switcher);
  const intro = document.querySelector('#opening > p');
  if (intro) {
    intro.classList.add('reading-lead');
    intro.dataset.label = config.guideName === 'flow-card' ? '今晚先记住' : '从这里开始';
    const first = intro.firstChild;
    if (first?.nodeType === 3) {
      const end = first.textContent.indexOf('。') + 1;
      if (end > 0) {
        const strong = document.createElement('strong');
        strong.textContent = first.textContent.slice(0, end);
        first.textContent = first.textContent.slice(end);
        intro.insertBefore(strong, first);
      }
    }
  }
  const chapters = [...document.querySelectorAll('#chapters > .chapter')];
  function groupParagraphs(chapter) {
    let wrapper = null, count = 0;
    for (const node of [...chapter.children].slice(1)) {
      if (node.tagName === 'P') {
        if (!wrapper || count === 2) {
          wrapper = document.createElement('div');
          wrapper.className = 'subsection surface-light guide-reading-group';
          chapter.insertBefore(wrapper, node); count = 0;
        }
        wrapper.append(node); count++;
      } else { wrapper = null; count = 0; }
    }
  }
  function emphasize(root, phrase) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.parentElement.closest('strong,a')) continue;
      const start = node.textContent.indexOf(phrase);
      if (start < 0) continue;
      const text = node.textContent, strong = document.createElement('strong');
      strong.textContent = phrase;
      node.replaceWith(document.createTextNode(text.slice(0,start)), strong, document.createTextNode(text.slice(start+phrase.length)));
      break;
    }
  }
  if (config.guideName === 'flow-card') {
    for (const chapter of chapters) {
      const heading = chapter.querySelector('h2').textContent;
      if (heading === '今晚怎么聊') {
        chapter.classList.add('posture','guide-route');
        const list = document.createElement('ol');
        for (const p of [...chapter.querySelectorAll(':scope > p')]) {
          const item = document.createElement('li');
          item.append(...p.childNodes); list.append(item); p.remove();
        }
        chapter.append(list);
      } else if (heading === '按今晚的精力伸缩') {
        chapter.querySelector('ul')?.classList.add('guide-options');
      } else if (heading === '心头一紧时') {
        const list = chapter.querySelector('ul');
        list?.classList.add('guide-responses');
        for (const item of list?.children || []) {
          const first = item.firstChild;
          if (first?.nodeType === 3) {
            const end = first.textContent.indexOf('：') + 1;
            if (end > 0) {
              const strong = document.createElement('strong');
              strong.textContent = first.textContent.slice(0,end);
              first.textContent = first.textContent.slice(end);item.insertBefore(strong,first);
            }
          }
        }
        for (const p of chapter.querySelectorAll(':scope > p')) p.classList.add('subsection','guide-repair');
      } else {
        groupParagraphs(chapter);
      }
    }
    const container = document.getElementById('chapters');
    for (const items of [chapters.slice(0,2), chapters.slice(2)]) {
      const column = document.createElement('div');
      column.className = 'guide-print-column';
      column.append(...items); container.append(column);
    }
    const ending = chapters.at(-1)?.lastElementChild;
    if (ending?.classList.contains('guide-reading-group')) {
      ending.classList.add('guide-ending');
      container.append(ending);
    }
  } else {
    for (const chapter of chapters) groupParagraphs(chapter);
    for (const phrase of ['先邀请孩子参与','给他说和不说的空间','先相信这也是一个完整的回应',
      '孩子拒绝后，就停在陪伴','让孩子纠正你的猜测','先确保当下安全','及时采取保护行动',
      '不需要让孩子认可报告的结论','不需要先套格式','当前环境能否读取','不从一长串家庭调查开始',
      '不能撤回此前已经发生的上传','及时处理能处理的副本','不要求先读完','先看对话记录和原话',
      '不要拿分析去对质孩子','备注完全可选','只有你确认后才进入长期知识',
      '给孩子选择保留、删除、分享范围的空间']) emphasize(document.getElementById('chapters'), phrase);
    for (const list of document.querySelectorAll('.chapter > ul')) list.classList.add('guide-tools');
  }
  document.documentElement.dataset.guideReady = 'true';
})();
