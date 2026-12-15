"""python3 codi/build.py -> ../web/index.html (the TV) + ../web/mando.html (the phones). Everything inlined, no external files."""
import base64, os, subprocess
H = os.path.dirname(os.path.abspath(__file__))
def rd(p): return open(os.path.join(H, p), encoding='utf-8').read()
subprocess.run(['python3', os.path.join(H, 'gen/cosins.py')], check=True, stdout=subprocess.DEVNULL)
def b64(p): return base64.b64encode(open(os.path.join(H, p), 'rb').read()).decode()
FONTS = ("@font-face{font-family:'T';src:url(data:font/woff2;base64,%s) format('woff2');}\n"
         "@font-face{font-family:'J';src:url(data:font/woff2;base64,%s) format('woff2');}") % (b64('fonts/tiny5-latin-400-normal.woff2'), b64('fonts/jersey-10-latin-400-normal.woff2'))
parts = {'FONTS': FONTS, 'PEERJS': rd('lib/peerjs.min.js'), 'QR': rd('lib/qrcode.js'),
         'SPR': rd('gen/cosins.js'), 'COMMON': rd('src/common.js'), 'TV': rd('src/audio.js') + rd('src/tv.js'), 'JOCS': '\n'.join(rd('src/' + f) for f in ('jocs_a.js', 'jocs_b.js', 'jocs_c.js')), 'START': rd('src/tv_start.js'), 'MANDO': rd('src/mando.js')}
OUT = os.path.join(H, '..', 'web') if not os.path.isdir(os.path.join(H, 'node_modules')) else os.path.join(H, 'web')
os.makedirs(OUT, exist_ok=True)
for src, out in (('src/tv.html', 'index.html'), ('src/mando.html', 'mando.html')):
    s = rd(src)
    for k, v in parts.items(): s = s.replace('/*@%s@*/' % k, v.replace('</script>', '<\\/script>'))
    open(os.path.join(OUT, out), 'w', encoding='utf-8').write(s)
    print(out, len(s))
