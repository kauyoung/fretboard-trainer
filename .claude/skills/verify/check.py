# Quick check of Fretboard Trainer: python .claude/skills/verify/check.py
import glob, os, re, subprocess, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
bad = []
def run(*cmd):
    r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode: bad.append(' '.join(cmd) + '\n' + (r.stderr or r.stdout)[-800:])
for f in sorted(glob.glob('*.js') + glob.glob('hand-test/*.js')): run('node', '--check', f)
run(sys.executable, 'build.py'); run(sys.executable, 'hand-test/build.py')
RULES = {'a path on this computer': r'[A-Za-z]:[\\/]+Users[\\/]', 'an email address': r'[\w.+-]+@(?:gmail|outlook|hotmail|icloud)\.com',
         'something like a key': r'AIza[\w-]{30,}|gh[pousr]_\w{30,}|sk-[\w-]{20,}|PRIVATE KEY'}
for f in ('fretboard-trainer.html', 'hand-test.html'):
    t = open(f, encoding='utf-8').read()
    for name, rule in RULES.items():
        if re.search(rule, t): bad.append(f'{f} contains {name}')
    if 'Content-Security-Policy' not in t: bad.append(f'{f} has no security policy')
# Em dashes are fine in code notes, not in text the player sees.
for f in ['index.html'] + sorted(glob.glob('*.js')):
    for i, line in enumerate(open(f, encoding='utf-8'), 1):
        if '\u2014' in re.sub(r'(^|\s)//.*|<!--.*?-->|/\*.*?\*/', '', line): bad.append(f'{f}:{i} has an em dash')
print('\n'.join(['FAILED'] + bad) if bad else 'ALL QUICK CHECKS PASSED'); sys.exit(bool(bad))
