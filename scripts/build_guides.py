"""Build the two bundled public guides as self-contained offline HTML."""
import base64
import hashlib
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GUIDE_VERSION = 'G-v1'
GUIDES = ('flow-card', 'parent-handbook')


def build_guide(name, output=None):
    if name not in GUIDES:
        raise ValueError('Unknown guide')
    source = ROOT / 'assets/guides' / (name + '.md')
    raw = source.read_bytes()
    text = raw.decode('utf-8-sig').replace('\r\n', '\n').replace('\r', '\n')
    title = next(line[2:] for line in text.splitlines() if line.startswith('# '))
    encoded = base64.b64encode(raw).decode('ascii')
    config = {'name': name, 'version': GUIDE_VERSION, 'markdownBase64': encoded,
              'sourceSha256': hashlib.sha256(raw).hexdigest()}
    web = ROOT / 'assets/web'
    style = (web / 'guide.css').read_text(encoding='utf-8')
    script = (web / 'guide.js').read_text(encoding='utf-8')
    marked = (web / 'vendor/marked.umd.js').read_text(encoding='utf-8')
    license_text = (web / 'vendor/marked-LICENSE.md').read_text(encoding='utf-8')
    settings = json.dumps(config, ensure_ascii=True).replace('<', '\\u003c')
    notices = {'marked': license_text}
    for filename in ('LICENSE', 'THIRD_PARTY_NOTICES.md'):
        if (ROOT / filename).exists():
            notices[filename] = (ROOT / filename).read_text(encoding='utf-8')
    license_data = json.dumps(notices, ensure_ascii=True).replace('<', '\\u003c')
    page = f'''<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><title>{html.escape(title)}</title><style>{style}</style></head>
<body class="{name}"><header class="toolbar"><a href="flow-card.html">流程卡</a><a href="parent-handbook.html">家长使用手册</a>
<a download="{source.name}" href="data:text/markdown;charset=utf-8;base64,{encoded}">保存文字版</a><button id="print-guide" type="button">打印或另存为 PDF</button></header>
<div class="layout"><aside><details id="contents"><summary>按问题查阅</summary><nav id="toc" aria-label="章节目录"></nav></details></aside>
<article><header class="title"><p>每日睡前新闻 · 随手指南</p><h1>{html.escape(title)}</h1></header>
<main id="content"></main><section id="fallback" aria-label="完整文字原稿"><pre>{html.escape(text)}</pre></section>
<footer>作者：阿昌 丨 公众号：阿昌正传</footer></article></div>
<script id="guide-settings" type="application/json">{settings}</script><script>{marked}</script><script>{script}</script>
<script type="application/json" id="guide-license">{license_data}</script></body></html>'''
    target = Path(output) if output else source.with_suffix('.html')
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(page.encode('utf-8'))
    return target


if __name__ == '__main__':
    for name in GUIDES:
        print(build_guide(name))
