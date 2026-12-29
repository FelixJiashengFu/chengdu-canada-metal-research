"""Small, deterministic reductions for the hosted build. No runtime tooling."""
import re


# Leave the contents of quoted strings and escapes untouched. Whitespace on
# the left of a pseudo-class can mean “descendant”, and calc() needs its spaces.
_CSS = re.compile(
    r'''"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\\.|/\*!.*?\*/|(?:[ \t\r\n\f]|/\*(?!!).*?\*/)+''',
    re.S,
)


def stylesheet(source):
    def compact(m):
        token = m[0]
        if token.startswith(('"', "'", '\\', '/*!')):
            return token
        left = source[m.start() - 1] if m.start() else ''
        right = source[m.end():m.end() + 1]
        return '' if left in '{:;,>}' or right in '{};,>' else ' '

    result = _CSS.sub(compact, source)
    if '</style' in result.lower():
        raise ValueError('Unexpected markup in stylesheet')
    return result


def script(source):
    """Drop indentation and standalone notes, never combine JS statements."""
    # Fall back intact if a future update introduces a multiline string.
    if '`' in source or '\\\n' in source:
        return source
    lines = (line.strip(' \t') for line in source.split('\n'))
    return '\n'.join(line for line in lines if line and not line.startswith('// ')) + '\n'


def atlas(html):
    # The archived SVG repeats the end point of each segment as the start
    # of the next one. Encode the repeat as a zero-length horizontal step.
    # Simply dropping it changes how WebKit paints joins on small screens.
    return re.sub(
        r'<svg class="atlas".*?</svg>',
        lambda m: re.sub(r'(L-?\d+\.\d+,-?\d+\.\d+)\1(?=[LMZ"])', r'\1h0', m[0]),
        html, count=1, flags=re.S,
    )
