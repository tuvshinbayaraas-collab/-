import { useEffect, useState } from "react";
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import { addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, setDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "./firebase.js";
import { videoId } from "./youtube.js";

const FAILED = "Хадгалж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.";
const EMPTY = { episode: 0, rating: 0, comment: "", later: false };

function useLive(path) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setItems(null);
    return onSnapshot(
      collection(db, path),
      (snap) => setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setError("Ачаалж чадсангүй. Хуудсаа дахин нээнэ үү."),
    );
  }, [path]);
  return [items, error];
}

function useHash() {
  const [hash, setHash] = useState(location.hash.slice(1));
  useEffect(() => {
    const on = () => setHash(location.hash.slice(1));
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return hash;
}

export default function App() {
  const [user, setUser] = useState(undefined);
  const [member, setMember] = useState(undefined);
  const [error, setError] = useState("");

  useEffect(
    () =>
      onAuthStateChanged(auth, async (u) => {
        setMember(undefined);
        setError("");
        setUser(u);
        if (!u) return;
        try {
          const snap = await getDoc(doc(db, "members", u.email.toLowerCase()));
          setMember(snap.exists() ? snap.data() : null);
        } catch {
          setError("Шалгаж чадсангүй. Хуудсаа дахин нээнэ үү.");
        }
      }),
    [],
  );

  const login = () => {
    setError("");
    signInWithPopup(auth, new GoogleAuthProvider()).catch(() => setError("Нэвтэрч чадсангүй."));
  };

  if (user && member) return <Club user={user} member={member} />;

  return (
    <main>
      <h1>Anime клуб</h1>
      {user === null && <button onClick={login}>Google-ээр нэвтрэх</button>}
      {user && member === null && (
        <>
          <p>{user.email} жагсаалтад алга. Админд хэлээрэй.</p>
          <button onClick={() => signOut(auth)}>Өөр хаягаар орох</button>
        </>
      )}
      {(user === undefined || (user && member === undefined && !error)) && <p>Уншиж байна…</p>}
      {error && <p role="alert">{error}</p>}
    </main>
  );
}

function Club({ user, member }) {
  const [list, error] = useLive("anime");
  const open = useHash();
  const anime = list?.find((a) => a.id === open);

  return (
    <main>
      {anime ? (
        <Watch key={anime.id} anime={anime} user={user} member={member} />
      ) : (
        <>
          <header>
            <h1>Anime клуб</h1>
            <button onClick={() => signOut(auth)}>Гарах</button>
          </header>
          {error && <p role="alert">{error}</p>}
          {!list && !error && <p>Уншиж байна…</p>}
          {list?.length === 0 && <p>Одоогоор хоосон.</p>}
          <ul className="list">
            {list?.map((a) => (
              <li key={a.id}>
                <a href={`#${a.id}`}>
                  <img src={a.episodes[0] && `https://i.ytimg.com/vi/${a.episodes[0].videoId}/mqdefault.jpg`} alt="" />
                  <span>{a.title}</span>
                </a>
              </li>
            ))}
          </ul>
          {member.admin && <AddAnime />}
        </>
      )}
    </main>
  );
}

function AddAnime() {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");

  const add = async (e) => {
    e.preventDefault();
    if (!title.trim()) return setMessage("Нэрээ бичнэ үү.");
    try {
      const ref = await addDoc(collection(db, "anime"), { title: title.trim(), episodes: [] });
      location.hash = ref.id;
    } catch {
      setMessage(FAILED);
    }
  };

  return (
    <form onSubmit={add}>
      <h2>Anime нэмэх</h2>
      <label>
        Нэр
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <button>Нэмэх</button>
      {message && <p role="alert">{message}</p>}
    </form>
  );
}

function Watch({ anime, user, member }) {
  const [notes, error] = useLive(`anime/${anime.id}/notes`);
  const [picked, setPicked] = useState(null);
  const [message, setMessage] = useState("");

  const mine = notes?.find((n) => n.id === user.uid);
  const me = { ...EMPTY, ...mine };
  // episode: хамгийн сүүлд нээсэн ангийн дугаар, 0 бол үзээгүй.
  const last = Math.max(anime.episodes.length - 1, 0);
  const index = Math.min(picked ?? Math.max(me.episode - 1, 0), last);
  const current = anime.episodes[index];

  const save = async (change) => {
    const { episode, rating, comment, later } = { ...me, ...change };
    setMessage("");
    try {
      await setDoc(doc(db, "anime", anime.id, "notes", user.uid), { name: member.name, episode, rating, comment, later });
      return true;
    } catch {
      setMessage(FAILED);
      return false;
    }
  };

  const pick = (i) => {
    setPicked(i);
    save({ episode: i + 1 });
  };

  const remove = async () => {
    if (!confirm(`«${anime.title}» устгах уу?`)) return;
    try {
      await deleteDoc(doc(db, "anime", anime.id));
      location.hash = "";
    } catch {
      setMessage(FAILED);
    }
  };

  return (
    <>
      <a className="back" href="#">← Жагсаалт</a>
      <h1>{anime.title}</h1>
      {current ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${current.videoId}`}
          title={`${anime.title}, ${index + 1}-р анги`}
          allow="fullscreen; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <p>Анги алга.</p>
      )}
      <div className="row">
        {anime.episodes.map((ep, i) => (
          <button key={i} aria-pressed={i === index} disabled={!notes} onClick={() => pick(i)}>
            {i + 1}-р анги
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {message && <p role="alert">{message}</p>}
      {notes && (
        <>
          <div className="row">
            <button aria-pressed={me.later} onClick={() => save({ later: !me.later })}>
              Дараа үзэх
            </button>
            <label>
              Үнэлгээ
              <select value={me.rating} onChange={(e) => save({ rating: Number(e.target.value) })}>
                <option value={0}>Өгөөгүй</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{n} од</option>
                ))}
              </select>
            </label>
          </div>
          <Comment initial={me.comment} save={save} />
          <h2>Найзууд</h2>
          <ul>
            {notes.map((n) => (
              <li key={n.id}>
                <b>{n.name}</b>
                {n.episode > 0 && `, ${n.episode}-р анги`}
                {n.rating > 0 && `, ${n.rating} од`}
                {n.later && ", дараа үзнэ"}
                {n.comment && <p>{n.comment}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
      {member.admin && <Admin anime={anime} remove={remove} />}
    </>
  );
}

function Comment({ initial, save }) {
  const [text, setText] = useState(initial);
  const [done, setDone] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setDone(await save({ comment: text.trim() }));
      }}
    >
      <label>
        Миний сэтгэгдэл
        <textarea
          maxLength={500}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setDone(false);
          }}
        />
      </label>
      <button>Хадгалах</button>
      {done && <span role="status"> Хадгаллаа.</span>}
    </form>
  );
}

function Admin({ anime, remove }) {
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState("");

  const update = async (episodes) => {
    setMessage("");
    try {
      await updateDoc(doc(db, "anime", anime.id), { episodes });
      return true;
    } catch {
      setMessage(FAILED);
      return false;
    }
  };

  const add = async (e) => {
    e.preventDefault();
    const id = videoId(url);
    if (!id) return setMessage("YouTube холбоос танигдсангүй.");
    if (await update([...anime.episodes, { videoId: id }])) setUrl("");
  };

  return (
    <form onSubmit={add}>
      <h2>Анги нэмэх</h2>
      <p>Албан ёсны сувгийн эсвэл өөрсдийн хийсэн бичлэг.</p>
      <label>
        YouTube холбоос
        <input value={url} onChange={(e) => setUrl(e.target.value)} />
      </label>
      <div className="row">
        <button>Нэмэх</button>
        {anime.episodes.length > 0 && (
          <button type="button" onClick={() => update(anime.episodes.slice(0, -1))}>
            Сүүлийн ангийг хасах
          </button>
        )}
        <button type="button" onClick={remove}>Anime устгах</button>
      </div>
      {message && <p role="alert">{message}</p>}
    </form>
  );
}
