# Packs the hand test into one file: python hand-test/build.py
import base64, os, sys
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here); sys.path.insert(0, root)
import re
from build import lock
read = lambda *p: open(os.path.join(*p), encoding='utf-8').read()
t = read(here, 'page.html'); idx = read(root, 'index.html')
three = re.search(r'https://cdnjs[^"\']*three\.min\.js', idx + read(root, 'app.js')).group(0); sri = re.search(r'sha\d+-[A-Za-z0-9+/=]+', (idx + read(root, 'app.js'))[(idx + read(root, 'app.js')).index(three) - 300:]).group(0)
fonts = ''.join(re.findall(r'<link[^>]*fonts\.g[^>]*>', idx))
js = '<!-- Hand model: WebXR Input Profiles, generic hand.\n' + read(here, 'left-hand.LICENSE.md').replace('--', '- -') + '-->\n'
js += f'<script src="{three}" integrity="{sri}" crossorigin="anonymous"></script>\n'
for f in ('theory.js', 'band.js', 'sound.js', 'song.js', 'lessons.js', 'guitar.js', 'neck3d.js'): js += '<script>\n' + read(root, f) + '</script>\n'
js += "<script>const HAND_MODEL='" + base64.b64encode(open(os.path.join(here, 'left-hand.glb'), 'rb').read()).decode() + "';</script>\n<script>\n" + read(here, 'hand.js') + '</script>\n<script>\n' + read(here, 'ball.js') + '</script>\n<script>\n' + read(here, 'tab.js') + '</script>'
open(os.path.join(root, 'hand-test.html'), 'w', encoding='utf-8', newline='\n').write(lock(t.replace('FONTS', fonts).replace('SCRIPTS', js)))
