# Where a translation's words go on a comic's pages (pepper-carrot.json, «words»): each speech in its own bubble (the white around the
# English words), each sound where, how big and how turned the English one was. Our words are in tr.py. Works on what `page.mjs get`
# put into the folder it is run in. Needs numpy, pillow, scipy.
#   python3 let.py E07P01 …    writes the pages' words into pepper-carrot.json; says what the page says that tr.py hasn't, by its
#                              number, and which words are small or had no bubble (tr.py: `at`, `x`, `y`, `s` give them a place)
import sys, re, json, math
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image, ImageFont
from scipy import ndimage
from tr import T, SOUND

S = "{http://www.w3.org/2000/svg}"
D = "{http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd}"
K = 1200 / 2481
CUT = 34
F = {w: ImageFont.truetype(f"fonts/shantell-sans/package/{d}/ShantellSans_{d}.ttf", 200) for w, d in ((500, "500Medium"), (800, "800ExtraBold"))}


def wide(t, s, w=500):
    return F[w].getlength(t) * s / 200


def mat(t):
    m = np.eye(3)
    for n, a in re.findall(r"(matrix|translate|scale|rotate)\(([^)]*)\)", t or ""):
        v = [float(x) for x in re.split(r"[ ,]+", a.strip())]
        if n == "matrix":
            k = np.array([[v[0], v[2], v[4]], [v[1], v[3], v[5]], [0, 0, 1]])
        elif n == "translate":
            k = np.array([[1, 0, v[0]], [0, 1, v[1] if len(v) > 1 else 0], [0, 0, 1]])
        elif n == "scale":
            k = np.array([[v[0], 0, 0], [0, v[1] if len(v) > 1 else v[0], 0], [0, 0, 1]])
        else:
            r = np.radians(v[0])
            k = np.array([[np.cos(r), -np.sin(r), 0], [np.sin(r), np.cos(r), 0], [0, 0, 1]])
        m = m @ k
    return m


def num(s, d=0.0):
    m = re.match(r"-?[\d.]+(e-?\d+)?", s or "")
    return float(m.group()) if m else d


def lines(e):
    def walk(n):
        s = "" if n.tag in (S + "flowRegion", S + "rect") else (n.text or "")
        for c in n:
            s += walk(c) + ("" if c.tag == S + "flowRegion" else (c.tail or ""))
        if n.tag == S + "flowPara" or (n.tag == S + "tspan" and n.get(D + "role") == "line"):
            s += "\n"
        return s

    return [x for x in (re.sub(r"\s+", " ", l).strip() for l in walk(e).split("\n")) if x]


def rows(p):
    r = ET.parse(f"pc/{p}.svg").getroot()
    base = np.asarray(Image.open(f"base/{p}.png").convert("RGB")).astype(int)
    en = np.asarray(Image.open(f"en/{p}.jpg").convert("RGB")).astype(int)
    b = base[CUT : CUT + en.shape[0]]
    h = min(b.shape[0], en.shape[0])
    diff = np.zeros(base.shape[:2], bool)
    diff[CUT : CUT + h] = np.abs(b[:h] - en[:h]).max(2) > 70
    out = []

    def go(e, m, st):
        m = m @ mat(e.get("transform"))
        st = dict(st)
        for k, v in re.findall(r"(?<![-\w])(fill|stroke|stroke-width|font-weight|opacity):\s*([^;]+)", e.get("style") or ""):
            st[k] = v.strip()
        if e.tag in (S + "flowRoot", S + "text"):
            ls = lines(e)
            if not ls:
                return
            for x in e.iter():
                if x is e or not (x.text or "").strip():
                    continue
                for k, v in re.findall(r"(?<![-\w])(fill|stroke|stroke-width|font-weight):\s*([^;]+)", x.get("style") or ""):
                    st[k] = v.strip()
            sizes = [num(x) for x in re.findall(r"font-size:([\d.]+)", " ".join((x.get("style") or "") for x in e.iter()))]
            s = max(sizes or [40])
            rect = next((x for x in e.iter(S + "rect")), None)
            if rect is not None:
                x, y, w, h = [num(rect.get(a)) for a in ("x", "y", "width", "height")]
            else:
                ts = [x for x in e.iter() if x.get("x") and x.get("y")]
                if not ts:
                    return
                x = min(num(a.get("x").split()[0]) for a in ts)
                y = min(num(a.get("y").split()[0]) for a in ts)
                w = max(wide(l, s) for l in ls)
                an = "text-anchor:middle" in ET.tostring(e, encoding="unicode")
                x -= w / 2 if an else 0
                y -= s
                h = s * 1.3 * len(ls)
            c = [(m @ np.array([a, q, 1]))[:2] for a, q in ((x, y), (x + w, y), (x + w, y + h), (x, y + h))]
            x0, x1 = min(a[0] for a in c), max(a[0] for a in c)
            y0, y1 = min(a[1] for a in c), max(a[1] for a in c)
            X0, X1, Y0, Y1 = [int(max(0, v)) for v in (x0 * K - 4, x1 * K + 4, y0 * K - 4, y1 * K + 4)]
            n = sum(max(1, math.ceil(wide(l, s) * 0.93 / w)) for l in ls) if rect is not None else len(ls)
            if abs(m[0, 1]) < 0.02 and abs(m[1, 0]) < 0.02:
                Y1 = min(Y1, int((y * m[1, 1] + m[1, 2] + (n * 1.25 + 0.25) * s * m[1, 1]) * K))
            txt = ET.tostring(e, encoding="unicode")
            mid = "text-align:center" in txt or "text-anchor:middle" in txt
            lh = 1.25 * s
            ww = min(max(wide(l, s) for l in ls), w if n > len(ls) else 1e9)
            o = (m @ np.array([x + (w / 2 if mid else ww / 2), y + lh * n / 2, 1]))[:2]
            if abs(m[0, 1]) < 0.02 and abs(m[1, 0]) < 0.02:
                X0, X1 = max(X0, int((o[0] - ww * m[0, 0] * 0.53) * K) - 9), min(X1, int((o[0] + ww * m[0, 0] * 0.53) * K) + 9)
            ink = diff[Y0:Y1, X0:X1]
            ys, xs = np.where(ink) if ink.size else ([], [])
            box = [X0 + xs.min(), Y0 + ys.min(), X0 + xs.max(), Y0 + ys.max()] if len(xs) > 8 else None
            out.append(
                dict(t=ls, s=s, m=m[:2, :2], box=box, reg=[X0, Y0, X1, Y1], st=st, o=o, left=None if mid else float((m @ np.array([x, y, 1]))[0]))
            )
            return
        for c in e:
            go(c, m, st)

    go(r, np.eye(3), {})
    return out, base


def wrap(words, room, s, w, cuts=()):
    # The words on exactly len(room) lines, none wider than its room, as even as they come.
    n = len(room)
    N = len(words)
    best = {(0, 0): (0, None)}
    for i in range(n):
        for a in range(N):
            if (i, a) not in best:
                continue
            for b in range(a + 1, N + 1):
                if any(a < c < b for c in cuts):
                    break
                L = wide(" ".join(words[a:b]), s, w)
                if L > room[i]:
                    break
                c = best[(i, a)][0] + ((room[i] - L) / room[i]) ** 2
                if (i + 1, b) not in best or c < best[(i + 1, b)][0]:
                    best[(i + 1, b)] = (c, a)
    if (n, N) not in best:
        return None
    out = []
    k = N
    for i in range(n, 0, -1):
        a = best[(i, k)][1]
        out.append(" ".join(words[a:k]))
        k = a
    return out[::-1]


def bubble(base, box, text, most, least=34, w=500, grow=46, others=(), oval=False):
    # The white joined to the first words' place, no farther than `grow` px from them.
    x0, y0, x1, y1 = box
    X0, Y0, X1, Y1 = max(0, x0 - grow), max(0, y0 - grow), min(base.shape[1], x1 + grow), min(base.shape[0], y1 + grow)
    white = base[Y0:Y1, X0:X1].min(2) >= 236
    lab, _ = ndimage.label(white)
    mid = lab[y0 - Y0 : y1 - Y0 + 1, x0 - X0 : x1 - X0 + 1]
    ids = np.bincount(mid[mid > 0]) if (mid > 0).any() else []
    if len(ids) == 0 or ids.max() < 0.55 * mid.size:
        if not oval:
            return None
        yy, xx = np.mgrid[Y0:Y1, X0:X1]
        m = (np.abs((xx - (x0 + x1) / 2) / ((x1 - x0) / 2 + 9)) ** 2.6 + np.abs((yy - (y0 + y1) / 2) / ((y1 - y0) / 2 + 9)) ** 2.6) <= 1
    else:
        m = lab == ids.argmax()
    # (Open to the white between the pictures: no farther that way than the first words went.)
    for side, cut in (
        (m[0], (slice(0, max(0, y0 - Y0 - 3)), slice(None))),
        (m[-1], (slice(y1 - Y0 + 4, None), slice(None))),
        (m[:, 0], (slice(None), slice(0, max(0, x0 - X0 - 3)))),
        (m[:, -1], (slice(None), slice(x1 - X0 + 4, None))),
    ):
        if side.sum() > 12:
            m[cut] = False
    for a, b, c, d in others:
        m[max(0, b - Y0 - 5) : max(0, d - Y0 + 6), max(0, a - X0 - 3) : max(0, c - X0 + 4)] = False
    cx0 = (x0 + x1) / 2 - X0
    cy0 = (y0 + y1) / 2 - Y0
    H, W = m.shape
    parts = [q.split(" ") for q in text.split("|")]
    pad = 5 if oval else 8
    cuts = [sum(map(len, parts[:i])) for i in range(1, len(parts))]
    spans = {}

    def span(cx):
        if cx not in spans:
            L = np.full(H, -1.0)
            for y in range(H):
                if not m[y, cx]:
                    continue
                l = np.where(~m[y, :cx])[0]
                r = np.where(~m[y, cx:])[0]
                L[y] = min(cx - (l[-1] + 1 if len(l) else 0), (r[0] if len(r) else W - cx)) - pad
            spans[cx] = L
        return spans[cx]

    for s in np.arange(most, least - 1, -2):
        lh = s * 1.12 * K
        got = []
        for dx in (0, -8, 8, -18, 18):
            cx = int(cx0 + dx)
            if not 0 <= cx < W:
                continue
            sp = span(cx)
            for n in range(len(parts), 10):
                for dy in (0, -6, 6, -13, 13, -22, 22):
                    top = cy0 + dy - n * lh / 2
                    room = []
                    for i in range(n):
                        a, b = int(top + i * lh + lh * 0.1), int(top + (i + 1) * lh + (0 if i < n - 1 else -lh * 0.02))
                        if a < 0 or b > H - 1:
                            room = None
                            break
                        room.append(2 * sp[a:b].min() / K)
                    if not room or min(room) < s:
                        continue
                    ls = wrap(sum(parts, []), room, s, w, cuts)
                    if ls:
                        got.append(
                            (
                                abs(dx) * 0.6
                                + abs(dy)
                                + 14 * sum(1 for l in ls if len(l) < 5)
                                + (10 if len(ls) > 1 and len(ls[-1]) < 0.4 * max(map(len, ls)) else 0)
                                + 40 * np.std([wide(l, s, w) / r for l, r in zip(ls, room)]),
                                n,
                                cx + X0,
                                cy0 + dy + Y0,
                                ls,
                            )
                        )
        if got:
            g = min(got, key=lambda q: q[0])
            return dict(x=round(g[2] / K), y=round(g[3] / K), s=int(s), t="|".join(g[4]))
    return None


def page(p):
    notes = []
    rs, base = rows(p)
    tr = dict(T.get(p, {}))
    res = []
    for i, r in enumerate(rs):
        if i in tr or any(isinstance(k, str) and str(i) in k.split("+") for k in tr):
            continue
        k = " ".join(r["t"])
        if k in SOUND:
            tr[i] = SOUND[k]
        else:
            notes.append(f"{p}.{i} not translated: {k}")
    for k, text in tr.items():
        if not text:
            continue
        own = {}
        if isinstance(text, dict):
            own = dict(text)
            text = own.pop("t")
        if not own.get("at"):
            text = re.sub(r" (?=(?:уу|үү|юу|юм|ээ|аа|өө|оо|л|ч|нь|шүү|дээ|даа|вэ|бэ|биз|биш|байна)(?:[ ?!.,…]|$))", "\u00a0", text)
        ids = [int(x) for x in str(k).split("+")]
        g = [rs[i] for i in ids]
        bs = [r["box"] or r["reg"] for r in g]
        box = [min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs)]
        at = own.pop("at", None)
        if at:
            box = [round(v * K) for v in at]
        r = g[0]
        big = max(g, key=lambda q: q["s"] * np.sqrt(abs(np.linalg.det(q["m"]))))
        m = r["m"]
        size = big["s"] * math.sqrt(abs(np.linalg.det(big["m"])))
        turned = abs(m[0, 1]) > 0.02 or abs(m[1, 0]) > 0.02
        st = r["st"]
        fill = st.get("fill", "#000000")
        sw = num(st.get("stroke-width"), 0)
        loud = st.get("stroke", "none") != "none" and sw >= 1.5 or size >= 58
        b = own.pop("b", None)
        loud = loud if b is None else bool(b)
        w = 800 if loud else 500
        done = None
        if at or not turned and fill in ("#000000", "#2b2b2b"):
            mine = [rs[i] for i in ids]
            far = [
                q["box"]
                for q in rs
                if not any(q is z for z in mine)
                and q["box"]
                and tr.get(rs.index(q) if False else next(j for j, z in enumerate(rs) if z is q), None) != ""
                and not (q["box"][0] <= box[0] + 2 and q["box"][2] >= box[2] - 2 and q["box"][1] <= box[1] + 2 and q["box"][3] >= box[3] - 2)
            ]
            done = bubble(
                base,
                box,
                text,
                own.pop("most", None) or (52 if 40 <= size <= 50 else min(size * 1.15, 64)) if not loud else size * 1.05,
                w=w,
                oval=bool(at),
                others=(
                    []
                    if at
                    else [
                        f
                        for f in far
                        if min(f[2], box[2]) - max(f[0], box[0]) < 0.6 * (box[2] - box[0])
                        or min(f[3], box[3]) - max(f[1], box[1]) < 0.25 * (box[3] - box[1])
                    ]
                ),
            )
        if done is None:
            ls = text.split("|")
            det = math.sqrt(abs(np.linalg.det(m))) or 1
            u = m / det
            s = r["s"] * det
            was = max(wide(l, s, w) for l in r["t"])
            now = max(wide(l, s, w) for l in ls)
            s2 = s * min(1.1, max(0.5, was * 0.98 / now)) * own.pop("z", 1) * (0.88 if text in SOUND.values() else 1)
            at = (
                r["o"]
                if turned
                and any(
                    q is not r
                    and min(q["reg"][2], r["reg"][2]) > max(q["reg"][0], r["reg"][0])
                    and min(q["reg"][3], r["reg"][3]) > max(q["reg"][1], r["reg"][1])
                    for q in rs
                )
                or len(ids) == 1
                and r["box"] is None
                else ((box[0] + box[2]) / 2 / K, (box[1] + box[3]) / 2 / K)
            )
            done = dict(x=round(float(at[0])), y=round(float(at[1])), s=round(s2, 1), t="|".join(ls))
            if r["left"] is not None and not turned and len(ids) == 1:
                done["x"] = round(r["left"] + now * s2 / s / 2)
            if turned or abs(u[0, 0] - 1) > 0.03:
                done["m"] = [round(float(v), 3) for v in (u[0, 0], u[1, 0], u[0, 1], u[1, 1])]
            if fill != "#000000":
                done["f"] = fill
            sk = st.get("stroke", "none")
            if sk not in ("none", fill):
                done["k"] = sk
                done["q"] = round(sw * det, 1)
            if not turned and fill in ("#000000", "#2b2b2b"):
                notes.append(f"{p}.{k} no bubble: {text[:30]} s{s2:.0f}")
        elif done["s"] < 44:
            notes.append(f'{p}.{k} small {done["s"]}: {text[:40]}')
        done.update(own)
        for q in ("k", "q"):
            if done.get(q, 1) is None:
                del done[q]
        if w != 500:
            done["b"] = 1
        res.append(done)
    return p, res, notes


def plain(v):
    return [plain(x) for x in v] if isinstance(v, list) else int(v) if isinstance(v, float) and v == int(v) else v


if __name__ == "__main__":
    from multiprocessing import Pool
    from pathlib import Path

    at = Path(__file__).with_name("pepper-carrot.json")
    book = json.loads(at.read_text())
    with Pool(4) as pool:
        done = pool.map(page, sys.argv[1:] or list(T), chunksize=1)
    for p, res, notes in done:
        book["words"][p] = [{k: plain(v) for k, v in w.items()} for w in res]
        if notes:
            print("\n".join(notes))
    one = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    episodes = ",\n".join(f"{one(k)}: {one(v)}" for k, v in book["episodes"].items())
    words = ",\n".join(f"{one(k)}: [\n" + ",\n".join(map(one, v)) + "\n]" for k, v in book["words"].items())
    about = json.dumps(book["about"], ensure_ascii=False, indent=1)
    at.write_text(f'{{\n"site": {one(book["site"])},\n"episodes": {{\n{episodes}\n}},\n"about": {about},\n"words": {{\n{words}\n}}\n}}\n')
    print(len(done), "pages")
