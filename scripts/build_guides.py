"""Build public guides with the edition's existing report template and renderer."""
import html
import json
from pathlib import Path
import re
import tempfile
from build_report_html import build

ROOT = Path(__file__).resolve().parents[1]
GUIDE_VERSION = 'G-v1'
GUIDE_VISUAL_VERSION = 'G-ui-v2'
GUIDES = ('flow-card', 'parent-handbook')


def build_guide(name, output=None):
    if name not in GUIDES:
        raise ValueError('Unknown guide')
    source = ROOT / 'assets/guides' / (name + '.md')
    target = Path(output) if output else source.with_suffix('.html')
    headline = '每日睡前新闻\n' + ('流程卡' if name == 'flow-card' else '家长使用手册')
    with tempfile.TemporaryDirectory() as directory:
        base = build(source, Path(directory) / 'base.html', headline=headline, audience='guide')
        page = base.read_text(encoding='utf-8')
    pattern = r'(<script id="report-settings" type="application/json">)(.*?)(</script>)'
    match = re.search(pattern, page, re.S)
    if not match:
        raise ValueError('Report template is missing settings')
    config = json.loads(match[2])
    config.update(guideName=name, guideVersion=GUIDE_VERSION, guideVisualVersion=GUIDE_VISUAL_VERSION,
                  version=GUIDE_VERSION, kind='家长使用指南', dateLabel='随手查阅')
    settings = json.dumps(config, ensure_ascii=True).replace('<', '\\u003c')
    page = page[:match.start(2)] + settings + page[match.end(2):]
    page = page.replace('class="paper"', 'class="paper guide-paper ' + name + '"', 1)
    if 'id="static-fallback"' not in page:
        original = source.read_text(encoding='utf-8-sig')
        fallback = '<section id="static-fallback" aria-label="完整文字原稿"><pre>' + html.escape(original) + '</pre></section>'
        page = page.replace('<section id="opening"', fallback + '<section id="opening"', 1)
    marker = 'const text = this.parser.parseInline(tokens);'
    if page.count(marker) != 1:
        raise ValueError('Report link renderer changed; review guide navigation adapter')
    local = "\n    const guideLinks = {'flow-card.md':'flow-card.html','parent-handbook.md':'parent-handbook.html'};\n    if (config.guideName && Object.prototype.hasOwnProperty.call(guideLinks, href)) return `<a href=\"${guideLinks[href]}\">${text}</a>`;"
    page = page.replace(marker, marker + local, 1)
    # The personal report exporter predates the fallback-ready marker. Its cloned
    # guide DOM is already rendered, so mark the export document accordingly.
    page = page.replace("stage.srcdoc='<!doctype html><html lang=\"zh-CN\"><head>",
                        "stage.srcdoc='<!doctype html><html lang=\"zh-CN\" data-report-ready=\"true\"><head>", 1)
    web = ROOT / 'assets/web'
    page = page.replace('</style>', '\n' + (web / 'guide-report.css').read_text(encoding='utf-8') + '</style>', 1)
    page = ('<script>' + (web / 'guide-report.js').read_text(encoding='utf-8') + '</script></body>').join(page.rsplit('</body>', 1))
    if 'id="ac-bedtime-license-notices"' not in page:
        notices = {f: (web / 'vendor' / f).read_text(encoding='utf-8')
                   for f in ('marked-LICENSE.md', 'html2canvas-LICENSE.txt')}
        data = json.dumps(notices, ensure_ascii=True).replace('<', '\\u003c')
        page = ('<script type="application/json" id="guide-license">' + data + '</script></body>').join(page.rsplit('</body>', 1))
    target.parent.mkdir(parents=True, exist_ok=True)
    temporary = target.with_suffix('.html.tmp')
    temporary.write_bytes(page.encode('utf-8'))
    temporary.replace(target)
    return target


if __name__ == '__main__':
    for name in GUIDES:
        print(build_guide(name))
