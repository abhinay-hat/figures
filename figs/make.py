"""Draws the figure for each post as inline SVG (python3 figs/make.py -> figs/<slug>.svg).
Every label comes from the post's own text. Colours come from the page's CSS classes,
so the drawings follow light and dark mode: .bx box, .hi the highlighted path, .no a branch that stops."""
from html import escape
W, H = 1200, 675

def svg(slug, title, body):
    body = body.replace('url(#ah)', f'url(#ah-{slug})')
    open(f'figs/{slug}.svg', 'w').write(
        f'<svg class="dg" viewBox="0 0 {W} {H}" role="img" aria-labelledby="t-{slug}" xmlns="http://www.w3.org/2000/svg">'
        f'<title id="t-{slug}">{escape(title)}</title>'
        f'<defs><marker id="ah-{slug}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'
        '<path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>' + body + '</svg>')

def box(x, y, w, h, lines, cls=''):
    t = ''.join(f'<text x="{x + w/2}" y="{y + h/2 + (i - (len(lines)-1)/2) * 28 + 9}" class="{"b" if i == 0 else "s"}" text-anchor="middle">{escape(l)}</text>' for i, l in enumerate(lines))
    return f'<g class="{cls}"><rect class="bx" x="{x}" y="{y}" width="{w}" height="{h}" rx="4"/>{t}</g>'

def arrow(x1, y1, x2, y2, label='', cls='', lx=None, ly=None, anchor='middle'):
    lab = f'<text class="v" x="{lx if lx is not None else (x1+x2)/2}" y="{ly if ly is not None else (y1+y2)/2 - 10}" text-anchor="{anchor}">{escape(label)}</text>' if label else ''
    return f'<g class="{cls}"><path class="ln" d="M{x1} {y1}L{x2} {y2}" marker-end="url(#ah)"/>{lab}</g>'

def path(d, cls=''):
    return f'<path class="ln {cls}" d="{d}" marker-end="url(#ah)"/>'

def note(x, y, s, cls='v', anchor='start'):
    return f'<text class="{cls}" x="{x}" y="{y}" text-anchor="{anchor}">{escape(s)}</text>'

# FIG. 01 plumb: a number reaches the answer only through SQL, and only if it is in the rows
b = ''
b += box(30, 70, 190, 90, ['Your question', 'in plain English'])
b += arrow(220, 115, 300, 115, 'goes to', 'hi')
b += box(300, 60, 230, 110, ['Planner', 'picks 1 of 5 routes'], 'hi')
b += arrow(530, 115, 620, 115, 'answer', 'hi')
b += box(620, 70, 230, 90, ['Model writes SQL', 'never the number'], 'hi')
b += arrow(850, 115, 930, 115, 'checked by', 'hi')
b += box(930, 60, 240, 110, ['Guard (sqlglot)', 'fits the loaded schema?'], 'hi')
b += box(250, 240, 330, 100, ['Other 4 routes', 'ask back · say what is missing', 'chat · dashboard'])
b += path('M415 170L415 240')
b += note(425, 212, 'no data question')
b += box(960, 245, 180, 80, ['Never runs', 'query refused'], 'no')
b += path('M1050 170L1050 245', 'no')
b += note(1060, 212, 'no')
b += path('M990 170L990 205L800 205L800 400', 'hi')
b += note(808, 300, 'yes', 'v hi-t')
b += box(640, 400, 320, 90, ['DuckDB runs it', 'rows come back'], 'hi')
b += arrow(640, 445, 560, 445, 'model writes', 'hi')
b += box(300, 400, 260, 90, ['Answer text', 'in plain English'], 'hi')
b += path('M430 490L430 560', 'hi')
b += box(250, 560, 360, 95, ['Number check', 'every number in the rows?'], 'hi')
b += arrow(610, 607, 700, 607, 'yes', 'hi')
b += box(700, 565, 300, 85, ['Answer + the SQL', 'shown together'], 'hi')
b += path('M250 607L190 607L190 520', 'no')
b += box(30, 430, 200, 90, ['Text replaced', 'number not shown'], 'no')
b += note(200, 640, 'no', 'v', 'end')
svg('plumb-number-check', 'Figure 1. How a number gets into a plumb answer', b)

# FIG. 03 Voice-Dub: the one human check sits after the first readable output
b = ''
steps = [('Video', 'in'), ('FFmpeg', 'pulls the audio'), ('Transcript', 'faster-whisper large-v3', 'pyannote: who speaks')]
b += box(30, 90, 150, 90, ['Video', 'any language'])
b += arrow(180, 135, 240, 135)
b += box(240, 90, 170, 90, ['FFmpeg', 'pulls the audio'])
b += arrow(410, 135, 470, 135)
b += box(470, 75, 280, 120, ['Transcript', 'faster-whisper large-v3', 'pyannote: who speaks'])
b += arrow(750, 135, 830, 135, 'stops for', 'hi')
b += box(830, 60, 340, 150, ['You read and fix it', 'in a Gradio app', 'seconds per word here'], 'hi')
b += path('M1000 210L1000 300L940 300', 'hi')
b += note(1010, 262, 'then', 'v hi-t')
b += box(640, 255, 300, 100, ['Translate', 'SeamlessM4T v2', 'length within 10%'], 'hi')
b += arrow(640, 305, 560, 305, '', 'hi')
b += box(290, 255, 270, 100, ['Cloned voice', 'XTTS-v2', 'speed within 5%'], 'hi')
b += arrow(290, 305, 220, 305, '', 'hi')
b += box(30, 255, 190, 100, ['Lips redrawn', 'LatentSync 1.6', 'Wav2Lip if it fails'], 'hi')
b += path('M125 355L125 430', 'hi')
b += box(30, 430, 230, 90, ['Dubbed video', 'in each speaker\'s voice'], 'hi')
b += f'<g class="no"><path class="ln" d="M940 420L300 420" marker-end="url(#ah)"/></g>'
b += note(620, 455, 'A word heard wrong and not fixed gets translated, spoken and lip-synced:', 'v', 'middle')
b += note(620, 485, 'more believable at every step, and harder to find in the finished video.', 'v', 'middle')
b += note(30, 620, 'Runs on one local GPU, one model at a time (built on an RTX 5090, 32 GB).', 's2')
svg('voice-dub-transcript-first', 'Figure 1. The Voice-Dub pipeline and where the human check sits', b)

# FIG. 02 eight quantization levels: speed against accuracy, from the measured table
rows = [('BF16', 518, 88.0, 7.9), ('Q8_0', 278, 88.7, 32.5), ('Q6_K', 270, 88.0, 28.8), ('Q5_K_M', 248, 87.3, 28.0),
        ('Q4_K_M', 241, 83.3, 30.5), ('Q4_K_M + imatrix', 241, 88.0, 30.3), ('IQ4_XS', 230, 88.0, 32.7), ('Q4_0', 230, 82.7, 32.8)]
x0, x1, y0, y1 = 130, 1130, 560, 70   # plot box
X = lambda t: x0 + (t - 0) / 35 * (x1 - x0)
Y = lambda a: y0 - (a - 82) / 7 * (y0 - y1)
b = f'<path class="ax" d="M{x0} {y1}L{x0} {y0}L{x1} {y0}"/>'
for t in range(0, 36, 5):
    b += f'<path class="gr" d="M{X(t)} {y0}L{X(t)} {y1}"/>' + note(X(t), y0 + 34, str(t), 's', 'middle')
for a in range(82, 90):
    b += f'<path class="gr" d="M{x0} {Y(a)}L{x1} {Y(a)}"/>' + note(x0 - 14, Y(a) + 8, f'{a}%', 's', 'end')
b += note((x0 + x1) / 2, y0 + 78, 'Tokens per second on the phone (Snapdragon 710, CPU, 6 threads)', 'v', 'middle')
b += f'<text class="v" transform="translate(40 {(y0+y1)/2}) rotate(-90)" text-anchor="middle">Commands right, of 150</text>'
place = {'BF16': (14, -16, 'start'), 'Q8_0': (-16, -20, 'end'), 'Q6_K': (-14, -14, 'end'), 'Q5_K_M': (-14, 26, 'end'),
         'Q4_K_M': (-14, 8, 'end'), 'Q4_K_M + imatrix': (0, 36, 'middle'), 'IQ4_XS': (14, -14, 'start'), 'Q4_0': (-14, 8, 'end')}
for n, mb, acc, tps in rows:
    hi = n == 'Q8_0'
    dx, dy, an = place[n]
    b += f'<circle class="{"pt hi" if hi else "pt"}" cx="{X(tps):.1f}" cy="{Y(acc):.1f}" r="{11 if hi else 8}"/>'
    b += note(X(tps) + dx, Y(acc) + dy, f'{n}{" (shipped)" if hi else ""} · {mb} MB', 'm hi-t' if hi else 'm', an)
svg('q8-beat-4-bit', 'Figure 1. Eight quantization levels of FunctionGemma 270M: speed against accuracy', b)
print('ok')
