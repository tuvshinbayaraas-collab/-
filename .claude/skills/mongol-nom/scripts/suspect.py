"""Монгол номын дахин харах өгүүлбэрүүд: урт, хуучин хэмжээ, гадаад үг, «тэр», «нь» олонтой."""
import re, sys

for f in sys.argv[1:]:
    text = open(f, encoding='utf-8').read().split('# Орчуулгын тухай')[0]
    if '\n:: ' not in text:
        print(f'{f}: «Уншихын өмнө» алга')
    for par in text.split('\n\n'):
        for s in re.split(r'(?<=[.!?…])\s+', par.strip()):
            why = []
            n = len(re.findall(r'\w+', s))
            if n > 25:
                why.append(f'{n} үг')
            if re.search(r'\b(фут|миль|инч|ярд)', s, re.I):
                why.append('хэмжээ')
            if re.search(r'[A-Za-z]{2,}', s):
                why.append('гадаад үг')
            if len(re.findall(r'\b(?:тэр|нь)\b', s, re.I)) > 4:
                why.append('«тэр», «нь» олон')
            if why:
                print(f'{f}: {", ".join(why)}: {s}')
