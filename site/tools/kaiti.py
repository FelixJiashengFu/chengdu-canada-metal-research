"""Kaiti for every Chinese character, on phones that have no such font of their own.

tools/make_kaiti.py cuts the font into the files below. A browser fetches only the files whose characters are on screen.
"""
from functools import cache
from hashlib import sha256
import json
import re
from .catalog import SITE, read

CHINESE = re.compile(r'[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]')
MARKS = '“”‘’—…'
# In the order the browser should ask them. Each character is in one file only.
ONLINE = ('core', 'home', 'research', 'names')
BRIEF = ONLINE[:3]
OFFLINE = (*ONLINE, 'offline')
EVERYTHING = 'U+2E80-9FFF,U+F900-FAFF,U+FF00-FFEF'


def path(name):
    return f'assets/kai-{name}.woff2'


def files(names=ONLINE):
    return {path(name): (SITE/path(name)).read_bytes() for name in names}


@cache
def characters():
    return json.loads(read(SITE/'assets/kai.json'))


def spans(text, others=None):
    """U+4E00,U+4E09-4E0B. Short gaps are bridged where no other file holds a character, which halves the list."""
    runs = []
    for code in sorted(map(ord, text)):
        if runs and (runs[-1][1] == code-1 or others is not None and code-runs[-1][1] < 512
                     and not any(chr(n) in others for n in range(runs[-1][1]+1, code))):
            runs[-1][1] = code
        else:
            runs.append([code, code])
    return ','.join(f'U+{a:X}' + (f'-{b:X}' if b > a else '') for a, b in runs)


def face(name, reach, folder, family='Lisheng Kai'):
    digest = sha256((SITE/path(name)).read_bytes()).hexdigest()[:12]
    # One weight serves all text. Without the range, browsers would smear a false bold over it.
    return (f'@font-face{{font-family:"{family}";src:url({folder}kai-{name}.woff2?v={digest}) format("woff2");'
            f'font-weight:400 900;font-display:swap;unicode-range:{reach}}}\n')


def css(names=ONLINE, folder=''):
    """The last file also answers for any character that no other file has, so its list need not be sent."""
    listed = characters()
    faces = [face(names[-1], EVERYTHING, folder)]
    # Browsers try the last matching rule first.
    everyone = set(''.join(listed.values()))
    for name in reversed(names[:-1]):
        own = set(listed[name]) - set(MARKS)
        faces.append(face(name, spans(own, everyone - own), folder))
    if 'home' in names:
        faces.insert(0, face('home', spans(MARKS), folder, 'Lisheng Kai Marks'))
    return ''.join(faces)


def missing(text, names=ONLINE):
    return set(CHINESE.findall(text)) - set(''.join(characters()[name] for name in names))
