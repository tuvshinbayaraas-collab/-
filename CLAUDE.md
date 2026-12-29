# Batnab: ажиллах дүрэм

Сайт `batnab/` дотор (React, Vite, Firebase). Дэлгэрэнгүй нь `batnab/README.md`.

## Хэрэглэгчийн өгөгдөл
- Хэрэглэгчийн өгөгдлийг гэмтээж болохгүй. Амьд өгөгдлийн санд зөвхөн багш тодорхой хүссэн үед, нөөц аваад бичнэ.
- Репо нийтэд нээлттэй: нууц үг, түлхүүр, тестийн зөв хариулт, бодолт, зураг, PDF оруулахгүй.
- Push зөвхөн хэрэглэгч тухайн мессежэндээ «push» гэж хэлсэн үед.
- Агентын хийсэн ажлыг хүлээж авахдаа «алдаагүй» гэдгээр биш, харагдах байдал, хэрэглээгээр нь шүүж, хүрэхгүй бол өөрөө
  нэмж сайжруулаад оруулна (эзний үг, 2026-12-22). Том шалгалт ok болсны дараа push, merge-ийг хүлээлгүй хийнэ.
- Шинэ төрлийн ажил эхлэхдээ find-skills-ээр хэрэгтэй skill байгаа эсэхийг үзэж, тохирохыг нь ашиглана (эзний үг, 2026-12-28).
  Шинийг суулгахын өмнө эх сурвалж, татсан тоог нь шалгаад эзнээс асууна.

## Бичих хэв маяг (сайтын текст, хэрэглэгчид өгөх хариулт)
- Энгийн, ярианы монгол хэлээр бич. Нэг санааг нэг удаа, богино хэл.
- Товч, мэдэгдлийн дор нэг мөр хангалттай. Хэрэглэгчийн мэддэг зүйлийг дахин бүү тайлбарла.
- «Гайхалтай!», «Баяр хүргэе!» зөвхөн жинхэнэ амжилтад. Анхаарлын тэмдэг, эмодзиг хэтрүүлэхгүй.
- «X биш, харин Y» гэх хиймэл эсрэгцүүлэл, заавал гурвалсан жагсаалт, өгүүлбэр дундах «—» зураасыг хэрэглэхгүй.
- Уриа шиг, орчуулга шиг хэллэг бичихгүй: «Өнгөө өөрөө зохионо», «Чиний өвөл», «Хэмнэлээ олжээ», «Чамд итгэж байсан» (эзний үг,
  2026-12-24). Зүйлийг байгаагаар нь нэрлэнэ: «Өөрийн өнгө», «Энэ өвөл хийсэн нь». Commit, PR-ын нэр, чатын хариулт ч мөн адил.
- «магадгүй», «байж болох»-ыг давхарлахгүй. Сонголт хэрэгтэй бол нэг санал, шалтгаантай нь хэл.
- Хариултыг шууд эхэл. «Мэдээж», «Туслахад баяртай» гэж эхлэхгүй, «Өөр юу хэрэгтэй вэ?» гэж дуусгахгүй.
- Гарчиг, товч өөрөө ойлгомжтой бол доор нь тайлбар бичихгүй.
- Алдааны мөр: юу болсон, одоо юу хийхийг хэлнэ. Буруутгахгүй, уучлал гуйхгүй, хошигнохгүй.
- Нэг зүйлийг сайт даяар нэг нэрээр нэрлэнэ. Товч, дарсны дараах мэдэгдэл нэг үгтэй байна («Хадгалах», «Хадгаллаа»).
- Сурагчид «чи» гэнэ. Багш, эцэг эхийн хэсэг хүндэтгэлтэй («та») үлдэнэ.
- Орчуулахад сонин сонсогдох нэр англиараа (эзний үг, 2026-12-24): Streak, Winter Pass, Duel, Invite, Live тэмцээн, Showcase,
  Frame, Banner, Effect, essay, nickname, leaderboard, картын өнгөний нэрс (Ocean, Sunset …), амжилтын
  нэрс (On Fire, Fixer …), Winter Pass-ийн бэлгийн нэрс (Snow Leopard, Ice Crown …), level, quest, аниме төрөл (Action, Drama …). Монголоороо: Профайл, Миний тухай, Цол, Тэмдэг, Зорилго, Дуртай
  сэдэв, Тооны карт, Медаль, Одон, Амжилт, Рекорд, Идэвх, Ахиц, Өнөөдрийн сорил, Түлхүүр, Ангийн дарга, энгийн өнгө, амьтан, тоглоомын нэр,
  титмийн эрдэнийн нэрс (оюу, шүр, номин, сувд, алт).

Эх сурвалж: Write Better, Talk Better (github.com/convivybuilder/write-better, MIT), Humanizer
(github.com/blader/humanizer, MIT). Санааг нь өөрийн үгээр: Primer (github.com/primer/design, MIT), Polaris
(github.com/shopify/polaris, Shopify-ийн лиценз).

## Дизайны дүрэм (сайтын харагдах байдал)
- Дарах зүйл хуруунд 44px-ээс багагүй. Жижиг текст товч, холбоосонд `hit` класс нэм (`src/index.css`).
- Оруулах талбар бүр нэртэй байна (`label` эсвэл `aria-label`). Зөвхөн placeholder хангалтгүй.
- Шошго, гарчгийг бүгдийг нь том үсгээр бичихгүй.
- Товчийг шалтгаангүй саарал болгохгүй. Дутуу бол товч намуухан харагдаж, дарахад юу дутууг нэг мөрөөр хэлнэ.
- Багтах боломжтой текстийг «…»-ээр таслахгүй, мөр шилжүүл.
- Гараар явахад сонгосон зүйл харагдана.
- Хуудас бүрт нэг h1, гарчгийн түвшин алгасахгүй.
- 320px өргөн утсан дээр болон үсгийг 200% томруулахад хажуу тийш гүйлгэхгүй.
- Хуудас, карт дараагийн нэг хийх зүйлийг харуулна. Гол товч нэг.
- Хоосон хэсэг юу гарахыг нэг мөрөөр хэлж, эхлэх товчтой байна. Тэг, хоосон хүснэгт харуулахгүй.
- Чухлыг эхлээд хэмжээ, зузаанаар, дараа нь өнгөөр ялгана. Нэг өнгө нэг утгатай: ногоон болсон, улбар шар streak, цэнхэр дарах.
- Хамаатай зүйлс ойрхон, ижил ажилтай зүйлс ижил харагдана.
- Сонгох цонхонд сонгосон нь дээрээ том харагдана, доор нь шигүү жагсаалт. Засах хуудас зайтай, нэг багана.
- Нэг хуудсанд өөрөө хадгалагддаг, товчоор хадгалдаг хоёрыг холихгүй. Хадгалсны дараа «Буцаах» байна.
- Шинэ зүйлийн мэдэгдлийг тухайн зүйлийнх нь дэргэд, нэг дор хоёроос олон биш. Хаасан бол дахин гарахгүй.
- Сурагч бага уншина: нэг картад нэг санаа, дараа юу хийх нь эхэнд. Тоо нь тод, нэр нь намуухан.
- Дарснаас хойш удаан утсан дээр ч 200 мс-ээс өмнө дэлгэц хариулна.
- Буруу хариулсан газарт нь тайлбарыг тэр дор нь, алдсан руугаа буцах замтай.
- Ажлын төгсгөлд юу хийснийг нь хэлж, дараагийнхыг санал болгоно.
- Багшийн тайланд эхлээд одоо хийж болох зүйл, дараа нь тоо.

### Нарийн ширийн
- Дугуй булангийн гадна хэмжээ = дотор хэмжээ + завсар. Дүрс тэмдгийг нүдээр голлуулна (гурвалжин, сум хазайж харагддаг).
- Солигддог тоо `tabular-nums`: тоо өсөхөд мөр үсрэхгүй. Гарчиг `text-balance`.
- Кирилл бичвэрийн мөрийн өндөр 1.4–1.6. Гарчиг 1.2 орчим.
- Дарах, гараар явах, ачаалж байх, хоосон, алдаа: таван байдал бүрийг нь үзнэ. Хулгана дээр очиход зүйл байрнаасаа хөдлөхгүй.
- Харанхуйд дээр байгаа зүйл нь цайвар өнгөтэй (сүүдрээр ялгарахгүй), өнгө нь цайварынхаас бүдэг.
- SVG `filter`, том `blur` утсан дээр удаан. Градиентаар орлуулна.
- Өргөн томьёо дотроо гүйнэ, хуудас хажуу тийш гүйхгүй.

### Алдаан дээр ажиллах
- Алдахад эхлээд хаана нь буруу байгааг зааж, дахин бодуулна. Бүтэн бодолт хамгийн сүүлд.
- Алдсаны төлөө бодлого нэмж төгсгөлийг нь холдуулахгүй.

### Профайл
- Карт дээр өөрийгөө харуулах зүйл л байна: зураг, нэр, цол, streak, Showcase. Идэвх, дараагийн амжилт, ахиц зөвхөн өөрт нь.
- Бусдад харагдах тоо хийсэн ажлыг нь харуулна. Муу дүн, алдаа, алгассан өдрийг бусдад харуулахгүй.
- Аль ч зүйлийг гурван даралтад солино. Шинэ чимэг нэмбэл «Бэлэн загвар»-т зохицох эсэхийг үзнэ (`lib/looksets.ts`).
- Өнгө сонгуулахдаа бэлэн хослолыг эхэнд, гараар тохируулахыг дараа нь. Сурагчийн сонгосон өнгийг шууд бүү тавь: `lib/own.ts`-ээр
  (харанхуйд гүн, цайварт бүдэг) гарга, бичвэр 4.5:1-ээс тод уншигдах ёстой.
- Өөрчилж байгаа зүйл нь гүйлгэхэд дээрээ, «Хадгалах» доороо харагдана (`Sheet stay`).
- Дараагийн амжилт хэдээс хэд болсныг, юу нээгдэхийг хэлнэ.

### Урамшуулал, хөдөлгөөн (Winter Pass)
- Алхам бүрт авах зүйлтэй, том нь ховор. Юу авахыг өөрийнх нь зураг, нэр дээр харуулна; гурав орчмыг нь нээх хүртэл «?» үлдээнэ.
- Эхлэх хүртэл хоног, битүү хайрцаг, таавар л харагдана (эзний үг, 2026-12-25). Шинэ зүйлийн нэрийг тоглоом, хонх, профайлд ч
  гаргахгүй. Багш урьдчилж үзнэ.
- Нээлтийн кино: эхний 2–3 секунд үггүй, хүчтэй зураг. Хөгжмийг нь түрүүлж хийгээд зургаа тааруулна. Үзэгдэл цааш богиносно (3–4
  секундээс 1 хүртэл), гол цохилтын өмнө богино чимээгүй, нэр нь 3 секундээс доошгүй зогсоно. Сурагч өөрөө дотор нь байна.
- Кино нэг удаа гарч, алгасах товчтой, дуу нь даралтаар эхэлнэ. Төгсгөлд нь event-ийн хэсгүүд нэг цэс болж, хуудсан дээр ч үлдэнэ.
- Утсан дээр зурахдаа бага хэмжээгээр зураад томруулна, том blur хийхгүй, бэлтгэлийг хэсэгчилж хуудсыг гацаахгүй. Зурж чадахгүй
  утсанд цэс нь шууд гарна.
- Санамсаргүй шагнал, «сүүлийн боломж» гэх шахалт, сул сурагчийг доош нь эрэмбэлсэн жагсаалт байхгүй. Хожуу эхэлсэн ч амжина,
  авсан оноо буурахгүй, дүнд нөлөөлөхгүй.
- Ангийнхныг цуг яваагаар нь харуулна (зураг, нэр), байр эзлүүлэхгүй. Олон хоног ороогүй, профайлаа нуусан сурагч гарахгүй.
- Найзаа сурагч өөрөө сонгоно, хэнийг сонгосныг зөвхөн тэр хоёр мэднэ. Өдөр алгасахад хасагдах зүйл байхгүй («Найзтайгаа»).
- Бэлгийг сурагч өөрөө нээнэ. Нээсэн газраа шууд зүүж, шууд буцаана.
- Хөдөлгөөн: дарахад 70–150 мс, жижиг зүйл 150–240 мс, том нь 400 мс орчим; зөвхөн `transform`, `opacity`. Дундуур нь дарвал шууд
  төгсгөл рүү. Дэлгэцээс гарсан, «хөдөлгөөн багасгах» тохиргоотой үед хөдлөхгүй. Секундэд 3-аас олон анивчихгүй.
- Гулсуулж үздэг зүйл товч, гараар бас явдаг байна.
- Эхний хоёр level дээр л зүүх зүйл авна. Оноо олон төрлийн ажлаас гарна, нэг төрлийн даалгавар дээр гацахгүй.
- Олон бэлэг дараалан нээхэд хөдөлгөөн саатуулахгүй: дарахад төгсгөл рүүгээ, дараагийнх нь шууд гарна.
- Баяр богино (2–3 өдөр), хооронд нь энгийн өдрүүд үлдээнэ.
- Сүүлийн level-ийн дараа ч авах зүйл үлдээнэ (титмийн эрдэнэ): түрүүлж дууссан сурагч зогсохгүй.
- Streak-ийн үг эхэлсэн сурагчийг үргэлжлүүлдэг, эхлээгүйг нь эхлүүлдэггүй. Эхлээгүйд нь нэрийг нь хэлсэн, нэг жижиг ажилтай
  сануулга өгнө.
- Том зураг эхний ачаалалд орохгүй: үг нь түрүүлж гарна, зургийг дараа нь `lazy`-гаар. Нүүр хуудас ~250 KB-аас (gzip) хэтрэхгүй.

Эх сурвалж: anthropics/skills frontend-design (Apache-2.0), github/annotation-toolkit (CC BY 4.0),
pr1mer-tech/WebGuidelines (MIT), vercel-labs/web-interface-guidelines (MIT), carbon-website (Apache-2.0).
Санааг нь өөрийн үгээр: Primer (MIT), Polaris (Shopify-ийн лиценз), raunofreiberg/interfaces, Discord-ын профайлын
бүтэц (github.com/discord/discord-api-docs, CC BY-SA 4.0), The Odin Project (github.com/TheOdinProject/curriculum,
CC BY-NC-SA 4.0). Хайлтаар уншсан судалгаа, туршлага: nngroup.com (teenagers, peak-end rule), web.dev (INP), refactoringui.com
(labels), blog.khanacademy.org, blog.duolingo.com (friend streak, core tabs), retrievalpractice.org (feedback), arxiv.org/abs/2305.16851
(багшийн самбар), newsroom.haas.berkeley.edu (найзтай зорилго), link.springer.com: s11423-023-10337-7, s10648-019-09498-w
(тоглоомжуулалт), s10648-025-10108-1 (байр эзлүүлэх); jakub.kr (details that make interfaces feel better), w3.org/TR/cyrl-lreq,
bugs.webkit.org 226321 (SVG filter), create.roblox.com (season pass design), developers.meta.com (seasonal events),
arxiv.org/abs/2310.10850, nber.org/papers/w34173 (streak, сануулга), educationaldatamining.org (EDM 2026, 432), dev.to/patilrb (reward moment), pcgamer.com (Marvel Rivals pass, trailers), blog.frame.io, gameanalytics.com
(трейлерийн эхлэл), ableton.com (high-impact sounds), medium.com/flaregames-blog, pocketgamer.biz (event-ийн цэс, эхлэхийн өмнөх үе),
web.dev (Hobbit), developer.arm.com, unicorn.studio (утсан дээрх WebGL).

---

<!-- Everything below is the agent team's and lives only on the agents' branch claude/friendly-thompson-0k41b5; it is not for the site. -->

# Batnab agent team (agents' branch only)

The main project here is the Batnab site in `batnab/` (React, Vite, Firebase Realtime Database; see `batnab/README.md`).
Work on it is done by a team of agents in three levels. The session the owner talks to is the **director**.

## Levels

1. **Director** (the session itself): takes the owner's request, or runs the daily check. It picks the sections the
   work touches, hands it to their leads, starts the workers, and reports to the owner. It delegates rather than
   writing code itself.
2. **Section leads** (`.claude/agents/batnab-lead-*.md`), one per section. A lead plans its section's work as worker
   tasks, then reviews what the workers did. Leads do not edit files.
3. **Workers** (`.claude/agents/batnab-worker.md`): each does one task written by a lead. The ideas section's workers
   are the idea makers (`.claude/agents/batnab-idea-maker.md`).

| Section (owner's name)      | Lead                     | Owns                                                                   |
| --------------------------- | ------------------------ | ---------------------------------------------------------------------- |
| Санаа                       | `batnab-lead-ideas`      | Ideas: gives idea makers points of view, filters their ideas, passes up only useful ones. Builds nothing. |
| Сурагчийн хэсэг             | `batnab-lead-student`    | What students use: `src/pages/` (not `admin/`), `src/components/`, `src/games/`, `src/tests/` |
| Багшийн хэсэг               | `batnab-lead-teacher`    | The teacher's dashboard: `src/pages/admin/`                            |
| Өгөгдөл, аюулгүй байдал     | `batnab-lead-data`       | `database.rules.json`, `src/lib/`, `scripts/`, `firebase.json`         |
| Шалгалт, чанар              | `batnab-lead-quality`    | Checks every change before it is committed                             |

## How the director runs the team

Subagents cannot start subagents, so the director does the dispatching for the leads:

1. Ask each lead whose section the work touches for a plan. A lead answers with worker tasks (goal, files, "done
   when") or says there is nothing to do.
2. Start one worker per task, giving it the lead's task text unchanged. Run workers at the same time only when their
   files don't overlap.
3. Send the workers' reports back to the same lead (continue it with SendMessage) for review. The lead accepts, or
   writes a fix task for a worker. After two rounds without acceptance, stop and tell the owner.
4. Give the whole change to the quality lead. Commit only after it passes, and push at once: a run cut off by the usage
   limit then loses only the piece in progress.
5. If the named agent types are missing (the session started on a branch without `.claude/agents/`), read the lead's or
   worker's file and start a general-purpose agent with the file's text as its instructions.

## Requests from the main chat

Since 2026-12-17 the owner has the team work only on what comes from the main Batnab chat ("YouTube site Batnab",
session `session_01JFMXwd7J3R53jpA8fCAVjk`, which builds the site on `claude/youtube-site-batnab-jfgjry`):

- **Its requests.** The main chat writes them in `AGENT_INBOX.md` on its branch, one `## R-<date>-<n>` heading each
  (what, why, files if known, done when, urgent or not). The file arrives with each run's merge. Only the main chat
  edits it; the team never does.
- **Its commits.** Each run checks the site commits since the last check, as below.

The director routes each request to the lead whose section it touches (several leads if it spans sections), and runs
it like any other work. Requests are handled in the inbox's order. Requests that are urgent come first. Each request's
status goes in «Үндсэн чатын хүсэлтүүд» in `AGENT_STATE.md`: хүлээн авсан, хийгдэж байна, дууссан (with the commit), or
эзэнд асуусан (with why).

Small questions about a request (what a page should keep, which of two ways) go to the main chat with `send_message`
(priority `later`), not to the owner; carry on with the rest of the request meanwhile. The owner is for what the Rules
below reserve: deploying, the real database, secrets, `.github`, the site's branch. The main chat also gave a list of
checks for each page of R-2026-12-17-2; it is in `AGENT_STATE.md`.

A request is still bound by the Rules below. If it asks to deploy, write to the real database, push to the site's branch
or `main`, change `.github`, or handle secrets, don't do it: put it under «Эзний шийдвэр хүлээж буй» and mark the request
«эзэнд асуусан». The same goes for a request that is unclear or that the lead thinks would harm students' data.

Files the main chat is changing are listed in `AGENT_STATE.md` under «Үндсэн чат одоо өөрчилж буй файлууд». Leads
don't plan changes to them and workers don't edit them, to keep its branch and ours from conflicting. A request or fix
that needs one is reported to the main chat instead.

The main chat may start a run at once, instead of waiting for the next run, by firing the scheduled task
`trig_01LQq1Ys4Ag7SMnhWwh3ZpK9`. If a run is already working, the request waits for the next one.

## Decisions: the main chat answers, the owner is not waited for

Everything that concerns the owner (questions, permissions, anything only they can do) goes through the main chat only.
Never ask the owner in another chat and never send PushNotification. If the main chat does not answer for a long
time, do the other tasks meanwhile.

From 2026-12-18 the owner works elsewhere and may not answer. They confirmed this themselves in the main chat and in the
chat that runs the team: the work and the merges go on without them. So a run does not stop to wait for the owner:

- A decision the work needs goes to the main chat with `send_message` (priority `later`); it decides. Keep working on
  what doesn't depend on it, or take the next request. A small choice you can make yourself: make it, and say in the
  report's «Юу хийсэн» what you chose and why.
- What only the owner can do goes to the main chat, which tells the owner: secret keys, writes to or cleaning of the real
  database, the teacher's settings. A choice is never put to the owner for approval, and nothing is sent to them directly.
- When a run stops before its work is done, tell the main chat with `send_message`, always.
- The main chat checks the pages, pushes them to its branch and merges its pull requests into `main` itself. It looks
  at the runs four times a day and starts one that has stopped.
- The Rules below do not change: the team never deploys, never writes to the real database, never pushes to `main` or to
  the site's branch, never touches `.github` or secrets.

## Ideas

Turned off by the owner on 2026-12-17, while the team works only on the main chat's requests. Run this only when the
owner or the main chat asks for ideas:

1. Ask `batnab-lead-ideas` for its points of view (tell it if the owner asked about one area).
2. Start one `batnab-idea-maker` per point of view, all at once, each with its task text unchanged.
3. Send all their ideas back to the same lead to filter.
4. Only the ideas the lead kept go to the owner, in the report under «Санаа», and into «Санал болгосон санаа» in
   `AGENT_STATE.md`. Nothing is built until the owner agrees; then it goes into «Дараалал».

## Rules

- Students use the live site. **Never deploy**: no `npm run deploy`, no `firebase deploy`, no workflow runs that deploy,
  no writes to the real database. Use the emulators for anything that needs a database.
- Never push to `main` or to the site's branch `claude/youtube-site-batnab-jfgjry`. Agent work goes to the agents'
  branch `claude/friendly-thompson-0k41b5`; merging it into the site and deploying are the owner's.
- Keep each change small and on topic. Follow the style of the file being changed, and the site's Mongolian wording:
  plain, short sentences.
- Never put secrets in code, commits or reports.
- If the owner's request is unclear, ask before starting.

## Report to the owner

From 2026-12-18, by the owner's own word (twice, in the chat that runs the team): **nothing goes to the owner**: no
report, no PushNotification, no «done», no «nothing to do». Everything goes to the main chat with `send_message`: the
messages described in «Each run» and, when something only the owner can do is needed (secret keys, writes to or
cleaning of the real database, the teacher's settings), one short message saying what is needed and where. The main
chat tells the owner if it has to.

The old report format below is not used; keep a message to the main chat to one or two lines. (Shape, if a longer one
is ever asked for: short Mongolian, plain words, no code, no file paths unless asked.)

```
**Товч тайлан** (огноо)
- Юу хийсэн: <хэсэг бүрээр нэг мөр>
- Үр дүн: <шалгалт давсан эсэх, юу өөрчлөгдсөн>
- Санаа: <шүүгдсэн санаа бүрээр нэг мөр; санаа гараагүй бол энэ мөрийг бичихгүй>
- Таны шийдэх зүйл: <зөвхөн эзэн л хийж чадах зүйл: нууц түлхүүр, жинхэнэ өгөгдлийн сан, багшийн тохиргоо; байхгүй бол «Байхгүй»>
- Branch: <нэр> (сайт руу хараахан ороогүй)
```

If nothing needed doing, one line is enough: «Бүх зүйл хэвийн.»

## Each run (twice a day)

If the run prompt still says «Each run (every 5 hours)» or to send the report to the owner with PushNotification, this section
and «Report to the owner» win: the owner said twice (2026-12-18) to send nothing to them, and no PushNotification.

The owner's scheduled task starts a new session twice a day (09:33 and 21:33 Ulaanbaatar time) on the agents' branch `claude/friendly-thompson-0k41b5`.
It holds the site's code, the team's files and `AGENT_STATE.md` (queue, work done, decisions waiting, ideas already
proposed, last check). One run:

1. Read `AGENT_STATE.md`. Take in the newest site code: `git fetch origin claude/youtube-site-batnab-jfgjry && git merge
   --no-edit FETCH_HEAD`. On a conflict outside `batnab/`, stop and tell the main chat.
   On a conflict inside `batnab/` the site's branch is the truth. If the agents' branch has work there that the main chat
   has not accepted (`git log --no-merges $(git merge-base FETCH_HEAD HEAD)..HEAD -- batnab` lists commits the site
   lacks), ask the main chat with `send_message` and wait. If not, take the site's version: `git merge --no-commit
   FETCH_HEAD`, then `git checkout FETCH_HEAD -- batnab`, check that `git diff FETCH_HEAD -- batnab` is empty, and commit.
   Don't use `-X theirs` for the whole merge: it would also overwrite this file's agent part. Whenever a run stops
   before its work is done, tell the main chat with `send_message`, not only the owner. Then read `AGENT_INBOX.md`, if it exists. Each request
   not yet in «Үндсэн чатын хүсэлтүүд» goes there as «хүлээн авсан».
2. **Stop early when there is nothing to do:** no site commits since «Шалгасан сайтын commit», and no main-chat request
   left to do. Then end, so the owner's usage limit goes to real work (no report to the owner).
3. **Check:** if the site has new commits, the quality lead reads only those, with the type check and build. Each real
   problem goes to its section's lead, workers, review and the quality lead, as above.
4. **Build:** take the first main-chat request («хийгдэж байна» before «хүлээн авсан»; urgent ones first), mark it
   «хийгдэж байна», and run it through its leads, workers, review and the quality lead. One request per run; a small
   one may be followed by the next if the run is still short. A lead may split a big request over runs; write what is
   left under it. The owner's «Дараалал» is no longer worked on, unless the owner says otherwise.
5. **Ideas:** only when asked (see Ideas).
6. After each piece the quality lead passes: update `AGENT_STATE.md` (the request's status in «Үндсэн чатын
   хүсэлтүүд», «Хийгдсэн» with the commit,
   «Эзний шийдвэр хүлээж буй», «Шалгасан сайтын commit», «Санаа гаргасан»), commit, and push to
   `claude/friendly-thompson-0k41b5`.
7. Nothing to the owner (no report, no PushNotification). When a main-chat request was worked on, tell the main chat
   with `send_message` (session `session_01JFMXwd7J3R53jpA8fCAVjk`, priority `later`) in these cases only: a page is done
   and ready to check (branch, commit, the last line of the check and the height before and after, in one or two
   lines), the run stopped, or something only the owner can do is needed (say what and where). No acknowledgements, no fixes to report, no FYI messages: the status in
   `AGENT_STATE.md` is the rest, and the main chat reads it from the agents' branch.

Working efficiently:
- Give leads and workers the paths and line numbers you already know, so nobody searches twice.
- Emulator and browser tests only when a change affects what a page does; otherwise the type check and build.
- Effort and token use (owner's own words, 2026-12-21: tokens went too fast, all chats stopped for two days when the
  7-day limit hit 100%). Model Sonnet 5.6 (`claude-sonnet-5-6`; owner's word 2026-12-22). Default effort `high`; small work (state edits, merges, one-line fixes) `low`
  or `medium`; `high` only for hard work. **Never `xhigh`.** The dispatcher starts the run session with
  `model: claude-sonnet-5-6`, `effort: high`. The director starts every lead, worker and idea maker with the Agent
  tool's `model: sonnet` and an `effort` chosen the same way. Their files say `model: sonnet`; the first run after 2026-12-22 checks once that it resolves to Sonnet 5.6 (e.g. the agent's own model name) and, if not, changes the files to `model: claude-sonnet-5-6`.
- Usage limit: when the 5-hour or the 7-day usage reaches 70%, start no new work. Push what is done, then wait for the
  reset. How to read it: at the start of the run and before each big step, call `list_events` on your own session with
  `kinds: ["rate_limit_event"]`, `limit: 100`. In the newest one, read `rate_limit_info.unifiedWindows.five_hour.utilization`
  and `seven_day.utilization`. If either is 0.70 or more, start no new work: push what is done and end. If it cannot be
  read, limit the run to one page; the main chat pauses the schedule when needed.
- One page per run, except small work (below).
- Small work, two workers at once (owner's own words, 2026-12-22: «жижиг ажилдаа 2 agent-ийг зэрэг ажиллуулж хурдан
  дуусгадаг болго»). Small means one worker finishes it in one go, 1 to 3 files; effort `low` or `medium`. Start two
  workers with two Agent calls in one message. The two tasks must not share a file: split the files before starting; if
  they overlap, run them one after the other. Neither touches `check/run.cjs`: workers write their checks in the report
  and the director adds them. Workers do not run the emulators or the big check (one set of ports). When both are done,
  one checker runs `check -- --big` once for both. One commit each. This lifts «one page per run» for small work: two
  small tasks per run. Big and design work stays with one worker. If the 5-hour usage is above 50%, do not run in
  parallel: go one at a time. The 70% rule above stays.
- Fewer agents (the owner asked to cut token use, 2026-12-18): one worker and one checker (the quality lead) for a page. The
  section lead plans only when a page needs a plan the director cannot write from the code, and reviews only when the
  checker found something. Read files and logs by the part you need (`sed -n`, `grep`), not whole. Don't read a page's
  whole transcript or another session's events when one line of its summary will do.
- The owner's main-chat session (the long one) does not do pages: the runs do. It steps in only when a run has stopped
  twice in a row.
- Stop the dev server and emulators when done.

## When work is cut off

The owner's usage limit can run out in the middle of work; nothing runs until it resets.

- In a session the owner talks to: when the owner writes again, first finish what was cut off (see `git status`,
  `git log` and the conversation), then go on with anything new.
- Scheduled runs: the schedule keeps going. The next run first finishes an item still marked «хийгдэж байна», from
  what was pushed, and checks every site commit since the last check, however long ago.

## Working on the site

```bash
cd batnab && npm ci
npx tsc -b            # type check
npm run build         # production build
# Emulators (Java is installed):
npx -y firebase-tools@14 emulators:start --only auth,database --project rgtbn-bb94f
VITE_FIREBASE_EMULATORS=true npm run dev            # http://localhost:3000
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:9000 \
  ADMIN_PASSWORD=teach123 node scripts/setup.mjs    # teacher: Admin / teach123
```

In the browser (Playwright and Chromium are installed): sign in at `/login`; the first-visit guide is closed with
«Алгасах». Check pages at phone width (390px) as well as on a computer. Test scripts stay out of the repo.
