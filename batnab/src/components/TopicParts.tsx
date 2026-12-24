import {ArrowDown, Camera, Check, Hourglass, ImageOff, Lightbulb, MessageSquare, RotateCcw, X} from 'lucide-react';
import {useEffect, useRef, useState, type FormEvent, type ReactNode} from 'react';
import AskButton from './Ask';
import ChoiceGrid, {ChoiceText} from './ChoiceGrid';
import ReportButton from './ReportMistake';
import {useDbConnected} from '../lib/connection';
import {auth} from '../lib/firebase';
import {answer, answerRound, LETTER_LABELS, lettersOf, normalize, readKey, sendWork, useTopicImage, useWork, verdict, type Letter, type Mark, type Problem} from '../lib/topics';
import VideoEmbed from './VideoEmbed';
import MathText from './MathText';
import HelpLadder, {HintBefore, type EarlyHint} from './HelpLadder';
import ZoomView from './ZoomView';
import {trimmed, trimmedNow, type Trimmed} from '../lib/trim';

/** Text with $math$; each line its own line. */
export function Rich({text, className = ''}: {text: string; className?: string}) {
  return (
    <div className={`space-y-2 leading-relaxed [overflow-wrap:anywhere] ${className}`}>
      {text.split(/\n/).map((line, i) =>
        line.trim() ? (
          <p key={i}>
            <MathText text={line} display="tall" />
          </p>
        ) : (
          <div key={i} className="h-1" />
        ),
      )}
    </div>
  );
}

/** `url`'s picture with its empty paper cut away (lib/trim); null while that is worked out. */
function useTrimmed(url: string | null | undefined) {
  const [t, setT] = useState<{from: string; to: Trimmed} | null>(null);
  useEffect(() => {
    if (!url) return;
    let live = true;
    trimmed(url).then((to) => live && setT({from: url, to}));
    return () => {
      live = false;
    };
  }, [url]);
  return !url ? null : t?.from === url ? t.to : (trimmedNow(url) ?? null);
}

/**
 * A topic picture: a grey box while it loads; a tap opens it full screen, to zoom in. `trim` (a problem's or its
 * solution's picture): the empty paper around the print cut away and the picture as wide as the card (up to twice its
 * size, and not taller than most of the screen), so the print is as big as it can be.
 */
export function TopicPicture({tid, iid, className = '', trim}: {tid: string; iid: string; className?: string; trim?: boolean}) {
  const url = useTopicImage(tid, iid);
  const [big, setBig] = useState(false);
  const cut = useTrimmed(trim ? url : null);
  if (url === undefined || (trim && url && !cut)) return <div className={`h-40 animate-pulse rounded-xl bg-neutral-800 ${className}`} aria-label="Зураг ачаалж байна" />;
  if (!url)
    return (
      <div className={`flex h-24 items-center justify-center gap-2 rounded-xl bg-neutral-800/60 text-sm text-neutral-500 ${className}`}>
        <ImageOff size={18} /> Зураг олдсонгүй
      </div>
    );
  return (
    <>
      <button type="button" onClick={() => setBig(true)} className={`block overflow-hidden rounded-xl bg-white ${className}`} aria-label="Зургийг томоор харах">
        {cut?.width ? (
          <img src={cut.url} alt="" width={cut.width} height={cut.height} className="mx-auto block h-auto w-full" style={{maxWidth: `min(${cut.width * 2}px, calc(80vh * ${(cut.width / cut.height).toFixed(4)}))`}} />
        ) : (
          <img src={cut?.url ?? url} alt="" className="mx-auto max-h-[28rem] w-auto max-w-full object-contain" />
        )}
      </button>
      {big && <ZoomView url={cut?.url ?? url} onClose={() => setBig(false)} />}
    </>
  );
}

export interface Outcome {
  a: string;
  key: string | null;
}

/** A student's photo of their working (`uid`'s, for the teacher): small, a tap shows it full size. */
export function WorkPhoto({uid, tid, pid, className = ''}: {uid: string; tid: string; pid: string; className?: string}) {
  const url = useWork(uid, tid, pid);
  const [big, setBig] = useState(false);
  if (url === undefined) return <div className={`h-24 w-32 animate-pulse rounded-lg bg-neutral-800 ${className}`} aria-label="Зураг ачаалж байна" />;
  if (!url) return null;
  return (
    <>
      <button type="button" onClick={() => setBig(true)} className={`block overflow-hidden rounded-lg bg-white ring-1 ring-neutral-700 ${className}`} aria-label="Бодолтын зургийг томоор харах">
        <img src={url} alt="Бодолтын зураг" className="max-h-40 w-auto max-w-full object-contain" />
      </button>
      {big && <ZoomView url={url} onClose={() => setBig(false)} />}
    </>
  );
}

/** The student's own photo of the working, once sent; while the teacher hasn't checked it, one can be added or put in its place. */
function MyWork({uid, tid, pid, sent, open, onSent}: {uid: string; tid: string; pid: string; sent: boolean; open: boolean; onSent: () => void}) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const connected = useDbConnected();
  const [error, setError] = useState('');
  const send = async () => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      await sendWork(tid, pid, file);
      setFile(null);
      onSent();
    } catch (e) {
      setError(/permission/i.test((e as Error).message) ? 'Зургийг илгээж чадсангүй. Хуудсаа дахин ачаална уу.' : (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (!sent && !open) return null;
  return (
    <div className="space-y-2">
      {sent && (
        <div>
          <p className="mb-1 text-xs text-neutral-500">Илгээсэн бодолтын зураг</p>
          <WorkPhoto uid={uid} tid={tid} pid={pid} />
        </div>
      )}
      {open && (
        <div className="flex flex-wrap items-center gap-2">
          <PickPhoto file={file} onFile={setFile} disabled={busy} label={sent ? 'Өөр зураг' : 'Бодолтын зураг нэмэх'} />
          {file && (
            <button type="button" onClick={send} disabled={busy} className="rounded-full bg-blue-500 px-4 py-1.5 text-sm font-semibold text-black hover:bg-blue-400 disabled:opacity-50">
              {busy ? 'Илгээж байна…' : sent ? 'Энэ зургаар солих' : 'Зургийг илгээх'}
            </button>
          )}
        </div>
      )}
      {/* Sent without a connection: it waits on the phone (lib/outbox), even if the app is closed. */}
      {busy && !connected && (
        <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-200" role="status">
          Интернэт алга байна. Зураг хадгалагдсан, интернэт орж ирэхэд илгээгдэнэ.
        </p>
      )}
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  );
}

/** "Бодолтын зураг": a photo of the working picked to send (with a look at it, and a way to take it off). */
function PickPhoto({file, onFile, disabled, label = 'Бодолтын зураг'}: {file: File | null; onFile: (f: File | null) => void; disabled?: boolean; label?: string}) {
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file) return setUrl('');
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {url ? (
        <span className="relative">
          <img src={url} alt="Илгээх бодолтын зураг" className="h-20 w-auto rounded-lg bg-white object-contain ring-1 ring-neutral-700" />
          <button
            type="button"
            onClick={() => onFile(null)}
            disabled={disabled}
            aria-label="Зургийг авах"
            className="absolute -right-2 -top-2 rounded-full bg-neutral-700 p-1 text-neutral-100 hover:bg-neutral-600"
          >
            <X size={12} />
          </button>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={disabled}
          className="hit flex items-center gap-1.5 rounded-full bg-neutral-800 px-3.5 py-1.5 text-sm font-medium hover:bg-neutral-700 disabled:opacity-50"
        >
          <Camera size={15} /> {label}
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label="Бодолтын зураг сонгох"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f?.type.startsWith('image/')) onFile(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}

/**
 * One problem for a student: pick А–Д (or write the answer), "Шалгах" records the first answer and shows whether it
 * was right, the right answer and the solution. "Дахин бодох" lets them try again just for practice (not recorded).
 * A problem the teacher gave no right answer is checked by the teacher: "Багшид илгээх" sends the answer, and the
 * teacher's word (`mark`: right or wrong, a note) shows when it comes; a mark also stands over the key's verdict.
 * The teacher (`teacher`) checks against the key without anything being recorded. With `review` (the mistakes
 * notebook) it starts as a practice try and reports whether it was right. `ask`: the "Багшаас асуух" button's label.
 */
export function ProblemView(props: {
  tid: string;
  p: Problem;
  num: number;
  first?: {a: string; w?: boolean};
  mark?: Mark | null;
  teacher?: boolean;
  /** How the answer that counts came out; `now`: answered just now, not one from before shown again. */
  onOutcome?: (o: Outcome, now: boolean) => void;
  /** An answer put in just now (not one shown from before): right by the key or not (null: no key, the teacher
   * checks it), and whether it was practice (a try after the one that counts). Not for the teacher. */
  onTry?: (t: {ok: boolean | null; practice: boolean}) => void;
  review?: (right: boolean) => void;
  ask?: string;
  heading?: string;
  /**
   * With `review`: wrong, the right answer and the solution wait behind a hint (the solution's first sentence), then
   * the whole solution, with a try again first.
   */
  stepped?: boolean;
  /** The notebook's: the hint (the same one) can be opened before answering. */
  early?: EarlyHint;
  /** With `review`: the first check counts (it isn't marked «дасгал» until it is done). */
  counts?: boolean;
  /** The topic done again from the start (2, 3…): `first` is this time's answer, and answering records it for this
   * time only (the first time's answers still count); nothing goes to the teacher to check. */
  round?: number;
  /** A line under the problem (the teacher's «алдаатай нь» view: how many got it wrong). */
  note?: ReactNode;
  /** The page says once what happens to the first answer, so the problem doesn't repeat it («Эхний хариулт багшид
   * харагдана.»; the line about a photo and the teacher's checking stays). */
  quiet?: boolean;
  /** Goes to the next problem still to do (`nextLabel`: or elsewhere): offered once this one is answered here (not on one answered before). */
  onNext?: () => void;
  nextLabel?: string;
  /** The page's own small controls (the notebook's), in the row with «Багшаас асуух». */
  tools?: ReactNode;
}) {
  const {tid, p, num, teacher, onOutcome, onTry, review, ask, heading, mark, stepped, early, round, note, quiet, tools, onNext, nextLabel = 'Дараагийн бодлого'} = props;
  const again2 = !!round && round > 1;
  const [help, setHelp] = useState(early?.opened ? 1 : 0);
  const first = review ? undefined : props.first;
  const [pick, setPick] = useState<string>('');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [practice, setPractice] = useState(!!review);
  const [reported, setReported] = useState(false);
  // The answer that counts (the first, or the notebook's first check): kept while the tries after it ("Дахин бодох")
  // are only practice, so one of those right never shows as if the problem had been solved right.
  const [rec, setRec] = useState<Outcome | null>(null);
  const [retried, setRetried] = useState(false);
  // Answered on this visit: the way to the next problem stands under it.
  const [justDone, setJustDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const connected = useDbConnected();
  const [error, setError] = useState('');
  // No right answer given: the teacher checks the answer.
  const byTeacher = !p.k && !practice && !again2;
  // A photo of the working, for the teacher to check (sent with the answer, or added after it while it waits).
  const [photo, setPhoto] = useState<File | null>(null);
  const [sentPhoto, setSentPhoto] = useState(false);
  const withPhoto = byTeacher && !teacher;
  // A photo alone is an answer only where one is written (an А–Д problem needs its letter, the key may be picked later).
  const photoAlone = withPhoto && p.kind === 'answer';
  const uid = auth.currentUser?.uid;

  // Answered before: show how it went.
  useEffect(() => {
    if (!first) return;
    let live = true;
    readKey(tid, p.id).then(
      (key) => {
        if (!live) return;
        const o = {a: first.a, key};
        // Practising meanwhile: that try stays on screen.
        if (!retried) setOutcome(o);
        setRec(o);
        onOutcome?.(o, false);
      },
      () => {},
    );
    return () => {
      live = false;
    };
    // Again when the teacher gives the right answer (or takes it back) while the page is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tid, p.id, first?.a, p.k]);

  const value = p.kind === 'choice' ? pick : byTeacher ? pick.trim().slice(0, 300) : normalize(pick);
  // Nothing to send yet: the button looks quiet, and pressed it says what's missing (it isn't greyed out unexplained).
  const empty = !value && !(photoAlone && photo && !first);
  const [need, setNeed] = useState(false);
  const check = async (e?: FormEvent) => {
    e?.preventDefault();
    if (empty) {
      setNeed(true);
      if (p.kind !== 'choice') (e?.currentTarget as HTMLFormElement | undefined)?.querySelector<HTMLElement>('input, textarea')?.focus();
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (practice || teacher || first) {
        const key = await readKey(tid, p.id);
        setOutcome({a: value, key});
        if (!teacher) onTry?.({ok: key === null ? null : verdict(value, key, null) === true, practice: true});
        if (review && !reported && key !== null) {
          setReported(true);
          setRec({a: value, key});
          review(verdict(value, key, null) === true);
        }
      } else {
        const key = again2 ? await answerRound(tid, p.id, round!, value) : await answer(tid, p.id, value, (withPhoto && photo) || undefined);
        if (withPhoto && photo) setSentPhoto(true);
        setPhoto(null);
        const o = {a: value, key};
        setOutcome(o);
        setRec(o);
        setJustDone(true);
        onOutcome?.(o, true);
        onTry?.({ok: key === null ? null : verdict(value, key, null) === true, practice: false});
      }
    } catch (err) {
      setError(/permission/i.test((err as Error).message) ? 'Хариултыг илгээж чадсангүй. Сэдэв хаагдсан эсэхийг багшаасаа асууна уу.' : /[а-яөү]/i.test((err as Error).message) ? (err as Error).message : 'Хариулт илгээгдсэнгүй. Интернэтээ шалгаад дахин дарна уу.');
    } finally {
      setBusy(false);
    }
  };
  const again = () => {
    setPractice(true);
    setOutcome(null);
    setPick('');
    setRetried(true);
  };

  const done = !!outcome;
  // The first answer's verdict: the teacher's mark, else the key; null while the teacher hasn't checked it.
  const counted = done && !practice && !teacher;
  const v = done ? verdict(outcome.a, outcome.key, counted ? mark : null) : null;
  const waiting = counted && v === null;
  const ok = v === true;
  const shownKey = outcome?.key ? (p.kind === 'choice' ? LETTER_LABELS[outcome.key as Letter] : outcome.key) : null;
  const solution = (p.sol || p.solImg || p.vid) && (
    <>
      {p.sol && <Rich text={p.sol} className="mt-2 text-sm text-neutral-200" />}
      {p.solImg && <TopicPicture tid={tid} iid={p.solImg} className="-mx-2 mt-2 w-[calc(100%+1rem)] sm:mx-0 sm:w-full" trim />}
      {p.vid && <VideoEmbed link={p.vid} className="mt-2" />}
    </>
  );
  // A try after the answer that counts: practice, shown apart (not green as a problem solved).
  const retry = retried && done && !!rec;
  // How the answer that counts went (the teacher's mark over the key).
  const recV = rec ? verdict(rec.a, rec.key, teacher ? null : mark) : null;
  const ring = !done || v === null || retry ? '' : ok ? 'ring-1 ring-green-500/40' : 'ring-1 ring-red-500/40';
  // The notebook, wrong: help a step at a time before the answer.
  const ladder = !!(review && stepped && v === false && help < 2);
  const firstStep = p.sol ? p.sol.split(/(?<=[.!?])\s+|\n+/).find((x) => x.trim()) : undefined;
  // Only a part of the solution is a hint, never the whole of it.
  const hint = firstStep && firstStep.trim() !== p.sol?.trim() ? firstStep : undefined;
  const fromTeacher = counted && mark;

  return (
    <li className={`rounded-2xl bg-neutral-900 p-4 sm:p-5 ${ring}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold">{heading ?? `${num}-р бодлого`}</span>
        {practice && !(review && props.counts && !reported) && <span className="rounded-full bg-neutral-800 px-2 py-0.5 text-[11px] text-neutral-400">дасгал</span>}
        {!p.k && !first && !practice && !again2 && <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-[11px] text-violet-200">багш шалгана</span>}
        {first && !practice && (
          <span
            className={`ml-auto rounded-full px-2 py-0.5 text-xs font-medium ${ok ? 'bg-green-500/15 text-green-300' : v === false ? 'bg-red-500/15 text-red-300' : waiting ? 'bg-violet-500/15 text-violet-200' : 'bg-neutral-800 text-neutral-400'}`}
          >
            {ok ? 'Зөв бодсон' : v === false ? 'Алдсан' : waiting ? 'Багш шалгаж байна' : 'Бодсон'}
          </span>
        )}
        {/* Practising after it: how the answer that counts went stays in view. */}
        {first && practice && rec && (
          <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-medium ${recV === true ? 'bg-green-500/15 text-green-300' : recV === false ? 'bg-red-500/15 text-red-300' : 'bg-violet-500/15 text-violet-200'}`}>
            {recV === true ? 'Зөв бодсон' : recV === false ? 'Алдсан' : 'Багш шалгаж байна'}
          </span>
        )}
      </div>
      {p.text && <Rich text={p.text} className="mt-2" />}
      {p.img && <TopicPicture tid={tid} iid={p.img} className="-mx-2 mt-3 w-[calc(100%+1rem)] sm:mx-0 sm:w-full" trim />}

      {teacher && !p.k && !practice ? (
        <p className="mt-4 rounded-xl bg-neutral-800/50 p-3 text-sm text-neutral-300">Сурагчид энэ бодлогын хариултаа танд илгээнэ. Сэдвийн «Шалгах» хэсэгт зөв, бурууг нь тэмдэглэнэ.</p>
      ) : (
        <form onSubmit={check} className="mt-4">
          {p.kind === 'choice' ? (
            <ChoiceGrid floor="4.5rem" className="gap-2">
              {lettersOf(p).map((l) => {
                const text = p.choices?.[l];
                const picked = (done ? outcome.a : pick) === l;
                const right = done && outcome.key === l;
                const style = done && retry
                  ? right
                    ? 'border-sky-500 bg-sky-500/10'
                    : picked
                      ? 'border-red-500 bg-red-500/15'
                      : 'border-neutral-800 opacity-60'
                  : done
                  ? right || (picked && ok)
                    ? 'border-green-500 bg-green-500/15'
                    : picked
                      ? v === null
                        ? 'border-violet-400 bg-violet-500/15'
                        : 'border-red-500 bg-red-500/15'
                      : 'border-neutral-800 opacity-60'
                  : picked
                    ? 'border-blue-500 bg-blue-500/15'
                    : 'border-neutral-700 hover:border-neutral-500';
                return (
                  <button
                    key={l}
                    type="button"
                    disabled={done}
                    aria-pressed={picked}
                    onClick={() => setPick(l)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${style}`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${retry && right ? 'bg-sky-500 text-black' : right || (picked && ok) ? 'bg-green-500 text-black' : picked ? (done ? (v === null ? 'bg-violet-500 text-black' : 'bg-red-500 text-black') : 'bg-blue-500 text-black') : 'bg-neutral-800'}`}
                    >
                      {LETTER_LABELS[l]}
                    </span>
                    {text && (
                      <ChoiceText>
                        <MathText text={text} display />
                      </ChoiceText>
                    )}
                  </button>
                );
              })}
            </ChoiceGrid>
          ) : byTeacher ? (
            <textarea
              value={done ? outcome.a : pick}
              disabled={done}
              onChange={(e) => setPick(e.target.value)}
              maxLength={300}
              rows={2}
              placeholder="Хариулт, товч бодолтоо бичнэ үү"
              aria-label="Хариулт"
              className={`w-full resize-y rounded-xl border bg-neutral-950 px-3 py-2.5 outline-none focus:border-blue-500 ${done ? (ok ? 'border-green-500' : v === false ? 'border-red-500' : 'border-violet-400') : 'border-neutral-700'}`}
            />
          ) : (
            <input
              value={done ? outcome.a : pick}
              disabled={done}
              onChange={(e) => setPick(e.target.value)}
              maxLength={40}
              placeholder="Хариултаа бичнэ үү"
              aria-label="Хариулт"
              className={`w-full rounded-xl border bg-neutral-950 px-3 py-2.5 outline-none focus:border-blue-500 sm:w-64 ${done ? (ok ? 'border-green-500' : v === false ? 'border-red-500' : 'border-violet-400') : 'border-neutral-700'}`}
            />
          )}
          {!done && withPhoto && !first && (
            <div className="mt-2">
              <PickPhoto file={photo} onFile={setPhoto} disabled={busy} />
            </div>
          )}
          {!done && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                disabled={busy}
                aria-disabled={empty || undefined}
                className={`btn min-w-28 ${empty ? 'btn-quiet text-neutral-400' : 'btn-main'}`}
              >
                {busy ? (byTeacher ? 'Илгээж байна…' : 'Шалгаж байна…') : byTeacher ? 'Багшид илгээх' : 'Шалгах'}
              </button>
              {early && hint && (
                <HintBefore
                  hint={hint}
                  open={help >= 1}
                  counts={early.counts}
                  onOpen={() => {
                    setHelp(1);
                    early.onOpen();
                  }}
                />
              )}
              {need && empty ? (
                <span role="status" className="text-sm text-amber-300">
                  {p.kind === 'choice' ? 'Эхлээд хариултаа сонгоорой.' : 'Эхлээд хариултаа бичээрэй.'}
                </span>
              ) : !practice && !first && !teacher && (byTeacher || !quiet) && (
                <span className="text-xs text-neutral-500">
                  {byTeacher ? 'Хариулт, бодолтын зураг багшид очно. Багш шалгаад зөв, бурууг хэлнэ.' : again2 ? `${round} дахь удаагийн хариулт хадгалагдана.` : 'Эхний хариулт багшид харагдана.'}
                </span>
              )}
            </div>
          )}
          {/* Sent without a connection: it waits on the phone (lib/outbox), even if the app is closed. */}
          {busy && !connected && !practice && !teacher && (
            <p className="mt-2 rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-amber-200" role="status">
              Интернэт алга байна. Хариулт хадгалагдсан, интернэт орж ирэхэд илгээгдэнэ.
            </p>
          )}
        </form>
      )}
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}

      {done && (
        <div className="mt-4 space-y-3">
          {withPhoto && counted && uid && <MyWork uid={uid} tid={tid} pid={p.id} sent={sentPhoto || !!first?.w} open={waiting} onSent={() => setSentPhoto(true)} />}
          {retry ? (
            <div>
              <p className={`flex flex-wrap items-center gap-2 font-semibold ${ok ? 'text-sky-300' : 'text-red-300'}`}>
                {ok ? <Check size={18} /> : <X size={18} />}
                {ok ? 'Дасгал: энэ удаа зөв.' : `Дасгал: буруу.${shownKey ? ` Зөв хариулт: ${shownKey}` : ''}`}
              </p>
              <p className="mt-1 text-sm text-neutral-400">
                {recV === false ? 'Дүнд эхний хариулт орно, тэр нь буруу байсан. Одоо бодох нь дасгал.' : 'Дүнд эхний хариулт орно. Одоо бодох нь дасгал.'}
              </p>
            </div>
          ) : waiting ? (
            <p className="flex flex-wrap items-center gap-2 font-semibold text-violet-200">
              <Hourglass size={18} /> Багшид илгээсэн. Багш шалгаад энд хариу өгнө.
            </p>
          ) : v === null ? (
            <p className="font-semibold text-neutral-300">Энэ бодлогод одоо шалгах хариулт алга.</p>
          ) : (
            <p className={`flex flex-wrap items-center gap-2 font-semibold ${ok ? 'text-green-400' : 'text-red-300'}`}>
              {ok ? <Check size={18} /> : <X size={18} />}
              {fromTeacher
                ? ok
                  ? 'Багш: зөв!'
                  : `Багш: буруу.${shownKey ? ` Зөв хариулт: ${shownKey}` : ''}`
                : ok
                  ? 'Зөв!'
                  : ladder
                    ? 'Буруу. Маргааш дахин гарна.'
                    : `Буруу. Зөв хариулт: ${shownKey}`}
            </p>
          )}
          {fromTeacher && mark.note && (
            <p className="flex items-start gap-2 rounded-xl bg-neutral-800/60 p-3 text-sm text-neutral-200">
              <MessageSquare size={16} className="mt-0.5 shrink-0 text-neutral-400" /> <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">{mark.note}</span>
            </p>
          )}
          {review && stepped && v === false && (
            <HelpLadder
              hint={hint}
              help={help}
              setHelp={setHelp}
              onRetry={again}
              last={<span className="sr-only">Зөв хариулт ба бодолт</span>}
            />
          )}
          {solution && !ladder && (
            <details open={v === false} className="rounded-xl bg-neutral-800/50 p-3">
              <summary className="hit flex cursor-pointer items-center gap-2 text-sm font-medium text-amber-200">
                <Lightbulb size={16} /> {p.sol || p.solImg ? `Бодолт${p.vid ? ' · видео' : ''}` : 'Видео тайлбар'}
              </summary>
              {solution}
            </details>
          )}
          {((outcome.key !== null && !review) || (justDone && onNext)) && (
            <div className="flex flex-wrap gap-2.5">
              {justDone && onNext && (
                <button type="button" onClick={onNext} className="btn btn-main press" data-next>
                  {nextLabel} <ArrowDown size={17} />
                </button>
              )}
              {outcome.key !== null && !review && (
                <button type="button" onClick={again} className="btn btn-quiet press">
                  <RotateCcw size={16} /> Дахин бодох
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {!teacher && (ask || tools) && (
        <div className="mt-2 border-t border-neutral-800 pt-1.5">
          <div className="help-row -mx-2">
            {tools}
            {ask && (
              <>
                <ReportButton what={{kind: 'topic', ref: tid, q: p.id, label: ask}} />
                <AskButton ctx={{s: 'p', t: tid, q: p.id, label: ask}} />
              </>
            )}
          </div>
        </div>
      )}
      {note}
    </li>
  );
}
