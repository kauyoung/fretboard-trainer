# Packs index.html and its scripts into one file: python build.py
import base64, hashlib, re

CDN = 'https://cdn.jsdelivr.net/'
def lock(t, extra=''):
    """Adds the page's security policy. Only the scripts packed here may run (each is listed by its fingerprint), and only these addresses may be used."""
    marks = ' '.join("'sha256-%s'" % base64.b64encode(hashlib.sha256(s.encode()).digest()).decode() for s in re.findall(r'<script>(.*?)</script>', t, re.S))
    policy = '; '.join([
        "default-src 'none'", f"script-src {marks} https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js https://www.youtube.com/iframe_api https://www.youtube.com/s/player/{extra}",
        "style-src 'unsafe-inline' https://fonts.googleapis.com", 'font-src https://fonts.gstatic.com', 'img-src data:', 'worker-src blob:', 'frame-src https://www.youtube-nocookie.com',
        f'connect-src {CDN}npm/@coderline/alphatab@1.9.0/ {CDN}gh/sfzinstruments/virtuosity_drums@9f04cf9a734527edfbb0a4eee1f674e45bbf71bc/ {CDN}gh/nbrosowsky/tonejs-instruments@622c2f1c32c8cfce4158ddc3eb26e518ddef37e5/',
        "base-uri 'none'", "form-action 'none'"])
    return t.replace('<meta charset="utf-8">', f'<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="{policy}">', 1)

def hand_model():
    """The 3D hand's shape as text, with its licence. index.html on its own has no model, so there the hand is not offered."""
    model = base64.b64encode(open('hand-test/left-hand.glb', 'rb').read()).decode()
    return '<!-- Hand model: WebXR Input Profiles, generic hand.\n' + open('hand-test/left-hand.LICENSE.md', encoding='utf-8').read().replace('--', '- -') + "-->\n<script>const HAND_MODEL='" + model + "';</script>\n"

if __name__ == '__main__':
    t = open('index.html', encoding='utf-8').read()
    for f in ('theory.js', 'band.js', 'sound.js', 'song.js', 'video.js', 'jam.js', 'lessons.js', 'guitar.js', 'neck3d.js', 'hand-test/hand.js', 'app.js'):
        tag = f'<script src="{f}"></script>'
        assert tag in t, f
        t = t.replace(tag, (hand_model() if f == 'hand-test/hand.js' else '') + '<script>\n' + open(f, encoding='utf-8').read() + '</script>')
    open('fretboard-trainer.html', 'w', encoding='utf-8', newline='\n').write(lock(t))
