# Nitidez de uma imagem: variância do Laplaciano (4 vizinhos) na luminância, a 1344 × 752 (as imagens maiores
# são reduzidas, para comparar como se vêem no ecrã); quanto maior, mais definição.
#   python tools/pipeline/medir_nitidez.py imagem1.png [imagem2.png ...]
#   python tools/pipeline/medir_nitidez.py --recorte x0,y0,x1,y1 imagem.png ...   (só uma zona, a 100%)
# Antes de medir passa uma mediana 3×3: tira o grão e o dither de um píxel (que enchem o Laplaciano sem ser
# definição) e deixa as arestas e o pormenor das texturas. Mostra também o valor sem a mediana.
import sys
from PIL import Image, ImageFilter

def nitidez(im):
    g = im.convert('L')
    w, h = g.size
    p = list(g.get_flattened_data()) if hasattr(g, 'get_flattened_data') else list(g.getdata())
    s = s2 = 0.0
    n = 0
    for y in range(1, h - 1):
        o = y * w
        for x in range(1, w - 1):
            i = o + x
            v = p[i - 1] + p[i + 1] + p[i - w] + p[i + w] - 4 * p[i]
            s += v; s2 += v * v; n += 1
    m = s / n
    return s2 / n - m * m

if __name__ == '__main__':
    args = sys.argv[1:]
    caixa = None
    if args and args[0] == '--recorte':
        caixa = tuple(int(v) for v in args[1].split(',')); args = args[2:]
    for f in args:
        im = Image.open(f).convert('RGB')
        if caixa:
            im = im.crop(caixa)
        elif im.size != (1344, 752):
            im = im.resize((1344, 752), Image.LANCZOS)
        print(f'{f.replace(chr(92), "/").split("/")[-1]:28s} nitidez sem grão {nitidez(im.filter(ImageFilter.MedianFilter(3))):8.1f}   (em bruto {nitidez(im):8.1f})')
