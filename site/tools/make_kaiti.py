"""Cut the Kaiti files again after new Chinese characters were added. verify.py says when that is needed.

    npm pack lxgw-wenkai-gb-web@1.530.0 && tar xzf lxgw-wenkai-gb-web-1.530.0.tgz
    python3 -m pip install fonttools brotli
    python3 site/tools/make_kaiti.py package/lxgwwenkaigb-medium

The website build itself needs neither the network nor these two packages.
"""
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont

from build import private_site, shared
from tools import domestic, kaiti
from tools.catalog import SITE
from tools.production import production_site

LICENSE = 'This Font Software is licensed under the SIL Open Font License, Version 1.1.'


def between(html, start, end):
    first = html.index(start)
    return html[first:html.index(end, first)]


def sets():
    """Which characters each file holds, from what the pages show first."""
    online = production_site(shared())
    page = online['research.html']
    first = (between(page, '<body', '<div class="view" id="view-china"')
             + between(page, '<nav id="pager"', '</footer>'))
    first = re.sub(r'<(script|noscript)\b.*?</\1>|<[^>]+>', ' ', first, flags=re.S)
    lists = domestic.FILES.values()
    text = lambda names, out: ''.join(out[name] for name in names if isinstance(out[name], str))
    hosted = [name for name in online if name.endswith(('research.html', 'market-brief.html')) or name == 'assets/portal.js']
    offline = private_site()
    wanted = {
        'core': '中文',  # The only Chinese on an English page is the button that leaves it.
        'home': first,
        'research': text(hosted, online),
        'names': text(lists, online),
        'offline': text([n for n in offline if n.endswith(('.html', '.js')) and not n.startswith('company/')], offline),
    }
    done, result = set(), {}
    for name, body in wanted.items():
        new = set(kaiti.CHINESE.findall(body)) - done
        done |= new
        result[name] = ''.join(sorted(new | set(kaiti.MARKS if name == 'home' else '')))
    return result


def cut(font, characters):
    options = subset.Options(layout_features=[], hinting=False, glyph_names=False, notdef_outline=True, name_IDs=['*'])
    options.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'vhea', 'vmtx']
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=characters)
    cutter.subset(font)


def collect(folder, characters):
    """The source comes in about two hundred files. Take what is needed from each and join it."""
    left, parts = set(map(ord, characters)), []
    with TemporaryDirectory() as work:
        for source in sorted(folder.glob('*.woff2')):
            font = TTFont(source)
            found = left & set(font.getBestCmap())
            if not found:
                continue
            left -= found
            cut(font, found)
            font.flavor = None
            parts.append(f'{work}/{len(parts)}.ttf')
            font.save(parts[-1])
        if left:
            raise SystemExit('The font lacks: ' + ''.join(map(chr, sorted(left))))
        joined = BytesIO()
        Merger().merge(parts).save(joined)
    return joined


def rename(font, name):
    """A changed copy may not keep the reserved name LXGW. Its copyright and licence stay in the file."""
    notice = font['name'].getDebugName(0)
    font['name'].names = []
    for key, value in {0: notice, 1: 'Lisheng Kai', 2: 'Regular', 3: 'Lisheng Kai '+name, 4: 'Lisheng Kai',
                       5: 'Version 1.530', 6: 'LishengKai-Regular', 13: LICENSE, 14: 'https://openfontlicense.org'}.items():
        font['name'].setName(value, key, 3, 1, 0x409)


def main(folder):
    listed = sets()
    joined = collect(folder, ''.join(listed.values()))
    for name, characters in listed.items():
        font = TTFont(BytesIO(joined.getvalue()), recalcTimestamp=False)
        cut(font, set(map(ord, characters)))
        rename(font, name)
        font['head'].created = font['head'].modified = 3786912000  # The start of 2024, so a new cut only differs in its characters.
        font.flavor = 'woff2'
        target = SITE/kaiti.path(name)
        font.save(target)
        print(target.name, len(characters), 'characters', target.stat().st_size, 'bytes')
    (SITE/'assets/kai.json').write_text(json.dumps(listed, ensure_ascii=False, indent=1)+'\n', encoding='utf-8')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
