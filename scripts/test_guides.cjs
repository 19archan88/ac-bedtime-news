/* Exercise actual guide builds and presentation scripts, including hostile input. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {JSDOM} = require('jsdom');
const root = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-guides-'));

function read(page, replacement) {
  const dom = new JSDOM(page, {runScripts:'outside-only'});
  const w = dom.window;
  w.TextDecoder = TextDecoder;
  w.matchMedia = () => ({matches:false, addEventListener(){}});
  if (replacement) {
    const node = w.document.getElementById('report-settings');
    const config = JSON.parse(node.textContent);
    config.markdownBase64 = Buffer.from(replacement).toString('base64');
    node.textContent = JSON.stringify(config);
  }
  const scripts = [...w.document.scripts].filter(s => s.type !== 'application/json');
  assert.equal(scripts.length, 5);
  assert.ok(scripts[3].textContent.includes('<html lang="zh-CN" data-report-ready="true"><head>'),
            'Exported guide clones must show rendered content, not the fallback');
  w.eval(scripts[0].textContent);
  w.eval(scripts[3].textContent);
  w.eval(scripts[4].textContent);
  assert.equal(w.document.documentElement.dataset.guideReady, 'true');
  return dom;
}

try {
  for (const name of ['flow-card','parent-handbook']) {
    const target = path.join(tmp, name + '.html');
    const python = process.env.PYTHON || 'python';
    const result = spawnSync(python, ['-B','-X','utf8','-c',
      'import sys; sys.path.insert(0,sys.argv[1]); from build_guides import build_guide; build_guide(sys.argv[2],sys.argv[3])',
      path.join(root,'scripts'), name, target], {encoding:'utf8'});
    assert.equal(result.status,0,result.stderr || result.error?.message);
    const page = fs.readFileSync(target,'utf8');
    const dom = read(page), doc = dom.window.document;
    const config = JSON.parse(doc.getElementById('report-settings').textContent);
    assert.equal(config.guideVisualVersion, 'G-ui-v2');
    assert.ok(doc.querySelector('.cover-art[src^="data:image/svg+xml"]'));
    assert.ok(doc.querySelector('.opening .reading-lead'));
    assert.ok(doc.querySelectorAll('.chapter .subsection').length > 0);
    assert.ok(page.includes(fs.readFileSync(path.join(root,'assets/web/report.css'),'utf8')));
    if (name === 'flow-card') assert.equal(doc.querySelectorAll('.guide-route>ol>li').length, 5);
    const raw = fs.readFileSync(path.join(root,'assets/guides',name+'.md'));
    assert.ok(Buffer.from(config.markdownBase64,'base64').equals(raw));
    assert.equal(doc.querySelector('#static-fallback pre').textContent,raw.toString('utf8').replace(/\r\n?/g,'\n'));
    assert.equal(doc.querySelector('#save-markdown').href.split(',')[1],config.markdownBase64);
    assert.equal(doc.querySelectorAll('#toc a').length,doc.querySelectorAll('#chapters h2').length);
    assert.ok(!(doc.getElementById('opening').textContent + doc.getElementById('chapters').textContent).includes('**'), 'Guide labels must render as emphasis, not Markdown markers');
    for (const link of doc.querySelectorAll('#toc a')) assert.ok(doc.querySelector(link.hash));
    const opposite = name === 'flow-card' ? 'parent-handbook' : 'flow-card';
    assert.ok(doc.querySelector(`#report a[href="${opposite}.html"]`));
    assert.equal(doc.querySelectorAll('script[src],link[rel="stylesheet"],iframe,img[src^="http"]').length,0);
    const original = new JSDOM('<main>'+dom.window.marked.parse(raw.toString('utf8'))+'</main>');
    for (const node of original.window.document.querySelectorAll('main p,main li,main h2')) {
      const normalized = s=>s.replace(/\s+/g,'');
      assert.ok(normalized((doc.getElementById('opening').textContent + doc.getElementById('chapters').textContent)).includes(normalized(node.textContent)));
    }
    original.window.close();
    dom.window.close();
    const hostile = read(page,'# 测试\n\n## 内容\n\n<script>window.bad=true</script>\n\n[恶意](javascript:alert(1)) [未知](other.md) [手册](parent-handbook.md)\n');
    assert.equal(hostile.window.bad,undefined);
    assert.equal(hostile.window.document.querySelectorAll('#report script').length,0);
    assert.equal(hostile.window.document.querySelectorAll('#report a[href^="javascript:"]').length,0);
    assert.equal(hostile.window.document.querySelectorAll('#report a[href="other.md"]').length,0);
    assert.ok(hostile.window.document.querySelector('#report a[href="parent-handbook.html"]'));
    hostile.window.close();
  }
  console.log('PASS both guide builds: complete content, source roundtrip, local navigation, offline resources and hostile input');
} finally {
  fs.rmSync(tmp,{recursive:true,force:true});
}
