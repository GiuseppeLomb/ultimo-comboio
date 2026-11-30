# Percentagem de píxeis âmbar, verde-água e escuros/neutros numa imagem (alvos e capturas da cena de teste):
#   python tools/pipeline/medir_cor.py imagem1.png [imagem2.png ...]
# Âmbar: matiz 15–55°, saturação ≥ 0,35, valor ≥ 0,12. Verde-água: matiz 140–210°, saturação ≥ 0,15, valor ≥ 0,06.
# O resto (quase preto, cinzento, outros tons) conta como escuro/neutro. Pretos profundos: valor < 0,1 (cerca de 25/255). As percentagens são de toda a imagem e,
# entre parênteses, só dos píxeis com cor (âmbar + verde-água), que é a proporção que interessa comparar.
import sys, colorsys
from PIL import Image

def medir(p):
    im = Image.open(p).convert('RGB')
    im.thumbnail((480, 480))
    n = am = te = pr = 0
    for r, g, b in im.getdata():
        h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        h *= 360; n += 1
        if v < 0.1: pr += 1
        if 15 <= h <= 55 and s >= 0.35 and v >= 0.12: am += 1
        elif 140 <= h <= 210 and s >= 0.15 and v >= 0.06: te += 1
    cor = max(am + te, 1)
    return am / n * 100, te / n * 100, (n - am - te) / n * 100, te / cor * 100, am / cor * 100, pr / n * 100

if __name__ == '__main__':
    for p in sys.argv[1:]:
        a, t, e, tc, ac, pr = medir(p)
        print(f'{p.replace(chr(92), "/").split("/")[-1]:32s} âmbar {a:5.1f}% | verde-água {t:5.1f}% | escuro/neutro {e:5.1f}% | pretos {pr:5.1f}%  (só cor: verde-água {tc:5.1f}%, âmbar {ac:5.1f}%)')
