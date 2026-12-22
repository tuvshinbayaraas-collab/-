import {Copy, Trash2} from 'lucide-react';
import {useState, type FormEvent} from 'react';
import Loading from '../../components/Loading';
import Sheet from '../../components/Sheet';
import {useLive} from '../../lib/live';
import {addCode, closeCode, deleteShow, readEpisodes, saveShow, showCode, showSecret, useCodes, writeEpisodes, type PromoCode, type Show} from '../../lib/promo';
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

/** A show made or changed: its name, a picture, and all its episodes in one field, a line for each. */
export function EditShow({show, inSecret, onClose}: {show: Show | null; inSecret?: boolean; onClose: () => void}) {
  const [title, setTitle] = useState(show?.title ?? '');
  const [cover, setCover] = useState(show?.cover ?? '');
  const [secret, setSecret] = useState(show?.secret ?? !!inSecret);
  const [first] = useState(() => writeEpisodes(show?.eps ?? []));
  const [text, setText] = useState(first);
  const [say, setSay] = useState('');
  const [busy, setBusy] = useState(false);
  const {eps, bad} = readEpisodes(text);
  const missing = !title.trim()
    ? 'Цувралынхаа нэрийг бичнэ үү.'
    : cover.trim() && !/^https:\/\/\S+$/.test(cover.trim())
      ? 'Зургийн линк https:// гэж эхэлнэ.'
      : bad || (!eps.length ? 'Ядаж нэг ангийн линк тавина уу.' : show && title.trim() === show.title && cover.trim() === show.cover && secret === show.secret && text === first ? 'Юу ч өөрчлөөгүй байна.' : '');
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (missing) return setSay(missing);
    setBusy(true);
    setSay('');
    saveShow(show, {title, cover, secret, eps}).then(done, (err) => {
      setBusy(false);
      setSay(why(err));
    });
  };
  const done = () => {
    onClose();
    // Moved to the other side: it isn't on this page any more.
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
  return (
    <Sheet title={show ? 'Цуврал засах' : 'Цуврал нэмэх'} onClose={onClose} wide>
      <form onSubmit={save} className="space-y-4" data-promo-edit noValidate>
        <label className="block text-sm font-medium">
          Нэр
          <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 120))} autoComplete="off" className={field} />
        </label>
        <label className="block text-sm font-medium">
          Ангиудын линк
          <span className="type-sub block font-normal">Мөр бүрт нэг линк. Урд нь нэрийг нь бичиж болно.</span>
          {/* A line stays a line (it goes sideways), so each episode is easy to find. */}
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setSay('');
            }}
            rows={8}
            wrap="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={'https://player.mediadelivery.net/play/…\nТөгсгөлийн анги https://youtu.be/…'}
            className={`${field} font-normal`}
          />
        </label>
        <p className={`-mt-2 text-sm ${bad ? 'text-amber-300' : 'text-neutral-400'}`} data-promo-count>
          {bad || `${eps.length} анги`}
        </p>
        <label className="block text-sm font-medium">
          Зургийн линк
          <span className="type-sub block font-normal">Заавал биш. Хоосон бол видеоных нь зураг, эсвэл зурсан тэнгэр гарна.</span>
          <input value={cover} onChange={(e) => setCover(e.target.value.slice(0, 1000))} inputMode="url" autoCapitalize="off" autoComplete="off" spellCheck={false} className={field} />
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
          <input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} className="h-5 w-5 shrink-0 accent-blue-500" />
          <span>
            Secret дотор байрлуулах
            <span className="type-sub block font-normal">Ердийн жагсаалтад харагдахгүй.</span>
          </span>
        </label>
        {say && (
          <p role="status" className="text-sm text-amber-300">
            {say}
          </p>
        )}
        <div className="flex flex-wrap gap-2 border-t border-neutral-800 pt-4">
          <button type="submit" disabled={busy} className={`btn grow ${missing ? 'btn-quiet text-neutral-400' : 'btn-main'}`}>
            {busy ? 'Хадгалж байна…' : 'Хадгалах'}
          </button>
          {show && (
            <button type="button" onClick={drop} className="btn btn-quiet text-red-300">
              <Trash2 size={16} aria-hidden /> Цувралыг устгах
            </button>
          )}
        </div>
      </form>
    </Sheet>
  );
}
