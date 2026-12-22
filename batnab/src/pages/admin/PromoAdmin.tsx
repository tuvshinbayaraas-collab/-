import {Copy, Trash2} from 'lucide-react';
import {useEffect, useRef, useState, type FormEvent} from 'react';
import Loading from '../../components/Loading';
import Sheet from '../../components/Sheet';
import {useLive} from '../../lib/live';
import {addCode, closeCode, deleteShow, KINDS, MAX_EPISODES, readEpisodes, saveShow, showCode, showSecret, useCodes, type Draft, type PromoCode, type Show} from '../../lib/promo';
import {navigate} from '../../lib/router';

const field = 'mt-1 w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2.5 text-base outline-none placeholder:text-neutral-500 focus:border-blue-500';
const why = (e: unknown) => `Болсонгүй: ${(e as Error).message}`;

/** «Найзуудын код»: a code for each friend, its link to send, who came in with it, and closing it. */
export function PromoCodes() {
  const codes = useCodes();
  const members = useLive('promoMembers', (v) => (v ?? {}) as Record<string, {code?: string}>);
  const users = useLive('users', (v) => (v ?? {}) as Record<string, {name?: string; username?: string}>);
  const [name, setName] = useState('');
  const [say, setSay] = useState('');
  // The link last copied; `text`: shown to copy by hand where the browser doesn't let the page do it.
  const [copied, setCopied] = useState<{code: string; text?: string} | null>(null);
  const copy = (code: string) => {
    const text = `${location.origin}/promo?code=${code}`;
    (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(
      () => setCopied({code}),
      () => setCopied({code, text}),
    );
  };
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setSay('Найзынхаа нэрийг бичнэ үү.');
    setSay('');
    addCode(name).then(
      (code) => {
        setName('');
        copy(code);
      },
      (err) => setSay(why(err)),
    );
  };
  const close = (c: PromoCode) => {
    if (!confirm(c.by ? `${c.name} цаашид орж чадахгүй болно. Кодыг хаах уу?` : `${c.name}-д өгсөн кодыг хаах уу?`)) return;
    closeCode(c, members?.[c.by]?.code).catch((err) => setSay(why(err)));
  };
  return (
    <section aria-label="Найзуудын код" data-promo-codes>
      <h2 className="type-section">Найзуудын код</h2>
      <p className="type-sub">Нэг код нэг хүнд үйлчилнэ. Линкийг нь илгээхэд код нь бичигдсэн байна.</p>
      <form onSubmit={add} className="mt-3 flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-[1_1_10rem] text-sm font-medium">
          Найзын нэр
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 60))} autoComplete="off" className={field} />
        </label>
        <button type="submit" className="btn btn-quiet min-h-12">
          Код үүсгэх
        </button>
      </form>
      {say && (
        <p role="status" className="mt-2 text-sm text-amber-300">
          {say}
        </p>
      )}
      {!codes || !members || !users ? (
        <Loading small />
      ) : (
        codes.length > 0 && (
          <ul className="rows mt-3">
            {codes.map((c) => {
              const who = users[c.by];
              return (
                <li key={c.code} className="row flex-wrap gap-y-2" data-promo-code={c.code}>
                  <span className="min-w-0 flex-[1_1_10rem]">
                    <span className="block font-semibold [overflow-wrap:anywhere]">{c.name}</span>
                    <span className="type-sub block [overflow-wrap:anywhere]">
                      {c.by ? (
                        `${who?.name || who?.username || 'Бүртгэл нь устсан хүн'} орсон`
                      ) : (
                        <>
                          <span className="font-mono">{showCode(c.code)}</span> · ашиглаагүй
                        </>
                      )}
                    </span>
                    {copied?.code === c.code && !c.by && (
                      <span role="status" className="block text-sm text-green-300 [overflow-wrap:anywhere]">
                        {copied.text ? <span className="select-all text-neutral-200">{copied.text}</span> : 'Линк хуулагдлаа.'}
                      </span>
                    )}
                    <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm">
                      <input
                        type="checkbox"
                        checked={c.secret}
                        onChange={(e) => void showSecret(c.code, e.target.checked).catch((err) => setSay(why(err)))}
                        aria-label={`${c.name}: Secret харуулах`}
                        className="h-5 w-5 shrink-0 accent-blue-500"
                      />
                      Secret харуулах
                    </label>
                  </span>
                  <span className="flex flex-wrap gap-2">
                    {!c.by && (
                      <button type="button" onClick={() => copy(c.code)} aria-label={`${c.name}: линк хуулах`} className="btn btn-quiet">
                        <Copy size={16} aria-hidden /> Линк
                      </button>
                    )}
                    <button type="button" onClick={() => close(c)} aria-label={`${c.name}: код хаах`} className="btn btn-quiet">
                      Хаах
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )
      )}
    </section>
  );
}

const chip = (on: boolean) => `btn px-3 font-medium ${on ? 'border border-blue-400 bg-blue-500/20 text-blue-200' : 'btn-quiet'}`;
/** So many episodes at a time. */
const PART = 50;
/** What is wrong with the link of the episode `n`; '' when nothing. */
const wrongLink = (url: string, n: number) => readEpisodes(url || '-').bad.replace(/^1-р мөрөнд/, `${n}-р ангид`).replace(/^1-р мөрийн/, `${n}-р ангийн`);

/**
 * A show made or changed. Its episodes are added many at once, a line for each; one that is there is picked by its
 * number and changed, moved or taken out on its own. Nothing is kept before «Хадгалах». `top`: it is first in the list.
 */
export function EditShow({show, inSecret, top, onClose}: {show: Show | null; inSecret?: boolean; top?: boolean; onClose: () => void}) {
  const [title, setTitle] = useState(show?.title ?? '');
  const [cover, setCover] = useState(show?.cover ?? '');
  const [secret, setSecret] = useState(show?.secret ?? !!inSecret);
  const [kinds, setKinds] = useState(show?.kinds ?? []);
  const [first, setFirst] = useState(false);
  const [eps, setEps] = useState<Draft[]>(show?.eps ?? []);
  const [text, setText] = useState('');
  const [on, setOn] = useState<number | null>(null);
  const [part, setPart] = useState(0);
  // The episodes as they were before one was taken out.
  const [out, setOut] = useState<{eps: Draft[]; n: number} | null>(null);
  const [say, setSay] = useState('');
  const [busy, setBusy] = useState(false);
  const more = readEpisodes(text);
  const wrong = eps.findIndex((e, i) => wrongLink(e.url, i + 1));
  const total = eps.length + more.eps.length;
  const was = show ? [show.title, show.cover, show.secret, show.kinds.join(), show.eps] : ['', '', !!inSecret, '', []];
  const changed = !!text.trim() || first || JSON.stringify([title.trim(), cover.trim(), secret, kinds.join(), eps]) !== JSON.stringify(was);
  const missing = !title.trim()
    ? 'Цувралынхаа нэрийг бичнэ үү.'
    : cover.trim() && !/^https:\/\/\S+$/.test(cover.trim())
      ? 'Зургийн линк https:// гэж эхэлнэ.'
      : wrong >= 0
        ? wrongLink(eps[wrong].url, wrong + 1)
        : more.bad || (!total ? 'Ядаж нэг ангийн линк тавина уу.' : total > MAX_EPISODES ? `Нэг цувралд ${MAX_EPISODES} хүртэл анги орно.` : changed ? '' : 'Юу ч өөрчлөөгүй байна.');
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (missing) {
      if (title.trim() && wrong >= 0) pick(wrong);
      return setSay(missing);
    }
    setBusy(true);
    setSay('');
    saveShow(show, {title, cover, secret, kinds, first, eps: [...eps.map((x) => ({...x, url: readEpisodes(x.url).eps[0].url})), ...more.eps]}).then(done, (err) => {
      setBusy(false);
      setSay(why(err));
    });
  };
  const done = () => {
    onClose();
    // Moved to the other side: its page isn't here any more.
    if (show && show.secret !== secret) navigate(show.secret ? '/promo?secret=1' : '/promo');
  };
  const drop = () => {
    if (!show || !confirm(`«${show.title}» цувралыг бүх ангитай нь устгах уу?`)) return;
    deleteShow(show).then(
      () => {
        onClose();
        navigate(show.secret ? '/promo?secret=1' : '/promo');
      },
      (err) => setSay(why(err)),
    );
  };
  const pick = (i: number | null) => {
    setOn(i);
    setSay('');
    if (i !== null) setPart(Math.floor(i / PART));
  };
  const change = (i: number, d: Partial<Draft>) => {
    setEps(eps.map((e, k) => (k === i ? {...e, ...d} : e)));
    setSay('');
  };
  const move = (i: number, to: number) => {
    const next = eps.filter((_, k) => k !== i);
    next.splice(to, 0, eps[i]);
    setEps(next);
    setOut(null);
    pick(to);
  };
  const parts = Math.ceil(eps.length / PART);
  const from = Math.min(part, Math.max(0, parts - 1)) * PART;
  return (
    <Sheet title={show ? 'Цуврал засах' : 'Цуврал нэмэх'} onClose={onClose} ask={() => busy || !changed || confirm('Хадгалаагүй өөрчлөлт арилна. Хаах уу?')} wide>
      <form onSubmit={save} className="space-y-5 [&_button]:scroll-mb-28 [&_input]:scroll-mb-28" data-promo-edit noValidate>
        <label className="block text-sm font-medium">
          Нэр
          <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 120))} autoComplete="off" className={field} />
        </label>
        {eps.length + (out ? 1 : 0) > 0 && (
          <div role="group" aria-labelledby="promo-edit-eps">
            <h3 id="promo-edit-eps" className="text-sm font-medium">
              Ангиуд
            </h3>
            <p className="type-sub">{on === null ? 'Засах ангийнхаа дугаар дээр дарна уу.' : `Нийт ${eps.length}`}</p>
            {parts > 1 && (
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Ангиудын хэсэг">
                {Array.from({length: parts}, (_, k) => (
                  <button key={k} type="button" aria-pressed={k * PART === from} onClick={() => setPart(k)} className={`${chip(k * PART === from)} tabular-nums`}>
                    {k * PART + 1}–{Math.min(eps.length, (k + 1) * PART)}
                  </button>
                ))}
              </div>
            )}
            <ol className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-1.5">
              {eps.slice(from, from + PART).map((e, k) => {
                const i = from + k;
                const bad = !!wrongLink(e.url, i + 1);
                return (
                  <li key={e.id ?? i}>
                    <button
                      type="button"
                      aria-pressed={i === on}
                      aria-label={`${i + 1}-р анги${e.title ? `: ${e.title}` : ''}${bad ? ', линк буруу' : ''}`}
                      onClick={() => pick(i === on ? null : i)}
                      className={`flex h-11 w-full items-center justify-center rounded-xl border font-semibold tabular-nums ${i === on ? 'border-blue-400 bg-blue-500/20 text-blue-200' : bad ? 'border-amber-400 bg-neutral-800 text-amber-300' : 'border-transparent bg-neutral-800 hover:border-neutral-600'}`}
                      data-promo-edit-ep={i + 1}
                    >
                      {i + 1}
                    </button>
                  </li>
                );
              })}
            </ol>
            {on !== null && eps[on] && (
              <EditEpisode
                key={eps[on].id ?? on}
                ep={eps[on]}
                i={on}
                count={eps.length}
                onChange={(d) => change(on, d)}
                onMove={(to) => move(on, to)}
                onOut={() => {
                  setOut({eps, n: on + 1});
                  setEps(eps.filter((_, k) => k !== on));
                  setOn(null);
                }}
              />
            )}
            <div role="status">
              {out && on === null && (
                <p className="mt-2 flex flex-wrap items-center gap-x-3 text-sm">
                  {out.n}-р ангийг хаслаа.
                  <button
                    type="button"
                    onClick={() => {
                      setEps(out.eps);
                      setOut(null);
                      pick(out.n - 1);
                    }}
                    className="hit font-medium text-blue-300 hover:underline"
                  >
                    Буцаах
                  </button>
                </p>
              )}
            </div>
          </div>
        )}
        <div>
          <label className="block text-sm font-medium">
            {show ? 'Анги нэмэх' : 'Ангиудын линк'}
            <span className="type-sub block font-normal">Мөр бүрт нэг линк. Урд нь нэрийг нь бичиж болно.</span>
            {/* A line stays a line (it goes sideways), so each episode is easy to find. */}
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setSay('');
              }}
              rows={show ? 3 : 8}
              wrap="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder={'https://player.mediadelivery.net/play/…\nТөгсгөлийн анги https://youtu.be/…'}
              className={`${field} font-normal`}
            />
          </label>
          <p className={`mt-1 text-sm ${more.bad ? 'text-amber-300' : 'text-neutral-400'}`} data-promo-count>
            {more.bad || (!show ? `${total} анги` : more.eps.length ? `${more.eps.length} анги нэмэгдэнэ, нийт ${total}` : '')}
          </p>
        </div>
        <div role="group" aria-labelledby="promo-edit-kinds">
          <h3 id="promo-edit-kinds" className="text-sm font-medium">
            Төрөл
          </h3>
          <p className="type-sub">Заавал биш. Олон цувралтай болоход төрлөөр нь шүүж үзнэ.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {KINDS.map(([k, name]) => (
              <button key={k} type="button" aria-pressed={kinds.includes(k)} onClick={() => setKinds(KINDS.map(([x]) => x).filter((x) => (x === k) !== kinds.includes(x)))} className={chip(kinds.includes(k))}>
                {name}
              </button>
            ))}
          </div>
        </div>
        <label className="block text-sm font-medium">
          Зургийн линк
          <span className="type-sub block font-normal">Заавал биш. Хоосон бол видеоных нь зураг, эсвэл зурсан тэнгэр гарна.</span>
          <input value={cover} onChange={(e) => setCover(e.target.value.slice(0, 1000))} inputMode="url" autoCapitalize="off" autoComplete="off" spellCheck={false} className={field} />
        </label>
        <div className="space-y-2">
          {show && !top && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
              <input type="checkbox" checked={first} onChange={(e) => setFirst(e.target.checked)} className="h-5 w-5 shrink-0 accent-blue-500" />
              Жагсаалтын эхэнд гаргах
            </label>
          )}
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
            <input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} className="h-5 w-5 shrink-0 accent-blue-500" />
            <span>
              Secret дотор байрлуулах
              <span className="type-sub block font-normal">Ердийн жагсаалтад харагдахгүй.</span>
            </span>
          </label>
        </div>
        {show && (
          <button type="button" onClick={drop} className="btn btn-quiet text-red-300">
            <Trash2 size={16} aria-hidden /> Цувралыг устгах
          </button>
        )}
        <div className="sticky bottom-[calc(-1*max(1.25rem,env(safe-area-inset-bottom)))] z-10 -mx-5 border-t border-neutral-800 bg-neutral-900 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          {say && (
            <p role="status" className="mb-2 text-sm text-amber-300">
              {say}
            </p>
          )}
          <button type="submit" disabled={busy} className={`btn w-full ${missing ? 'btn-quiet text-neutral-400' : 'btn-main'}`}>
            {busy ? 'Хадгалж байна…' : 'Хадгалах'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** The episode picked: its name, link and number, or out with it. */
function EditEpisode({ep, i, count, onChange, onMove, onOut}: {ep: Draft; i: number; count: number; onChange: (d: Partial<Draft>) => void; onMove: (to: number) => void; onOut: () => void}) {
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState(String(i + 1));
  useEffect(() => setPlace(String(i + 1)), [i]);
  // Seen whole, above the bar with «Хадгалах».
  useEffect(() => {
    // (Nothing given back: newer browsers return a promise here, which isn't a clean-up.)
    box.current?.scrollIntoView({block: 'nearest'});
  }, []);
  const put = () => {
    const n = Math.min(count, Math.max(1, Number(place) || i + 1));
    setPlace(String(n));
    if (n !== i + 1) onMove(n - 1);
  };
  const bad = wrongLink(ep.url, i + 1);
  return (
    <div ref={box} className="mt-3 scroll-mb-28 space-y-3 rounded-2xl border border-neutral-700 p-4" role="group" aria-label={`${i + 1}-р анги`} data-promo-edit-one>
      <label className="block text-sm font-medium">
        Ангийн нэр
        <input value={ep.title} onChange={(e) => onChange({title: e.target.value.slice(0, 120)})} placeholder={`${i + 1}-р анги`} autoComplete="off" className={field} />
      </label>
      <label className="block text-sm font-medium">
        Линк
        <input value={ep.url} onChange={(e) => onChange({url: e.target.value.trim()})} aria-invalid={!!bad} inputMode="url" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} className={field} />
      </label>
      {bad && <p className="text-sm text-amber-300">{bad}</p>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="block text-sm font-medium">
          Дугаар
          <input
            value={place}
            onChange={(e) => setPlace(e.target.value.replace(/\D/g, '').slice(0, 3))}
            onBlur={put}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              put();
            }}
            inputMode="numeric"
            enterKeyHint="done"
            autoComplete="off"
            className={`${field} block max-w-24 text-center tabular-nums`}
          />
        </label>
        <button type="button" onClick={onOut} className="btn btn-quiet min-h-12 text-red-300">
          <Trash2 size={16} aria-hidden /> Ангийг хасах
        </button>
      </div>
    </div>
  );
}
