import {Download} from 'lucide-react';
import {useState} from 'react';
import ReadyButton from '../../components/ReadyButton';
import Switch, {SavedNote, useSavedNote} from '../../components/Switch';
import {pushSupport} from '../../lib/push';
import {hidePushBar, usePushBarHidden} from '../../lib/pushBar';
import {useSettings, saveSetting, type Settings} from '../../lib/settings';
import {TESTS} from '../../tests';
import {untilReset} from '../../lib/week';
import BackupSection from './Backup';
import SignInsSection from './SignIns';
import {download, resultsCsv, type AdminData} from './data';
import Loading from '../../components/Loading';

export default function SettingsTab({data}: {data: AdminData}) {
  const settings = useSettings();
  const [error, setError] = useState('');
  const [saved, flash] = useSavedNote();
  const pushHidden = usePushBarHidden();
  if (!settings) return <Loading small />;
  // The «Мэдэгдэл унтраатай» line (hidden with its X): back from here, until notifications are on here.
  const pushLine = pushSupport() !== 'no' && typeof Notification === 'function' && Notification.permission !== 'granted';

  const change = <K extends keyof Settings>(name: K, value: Settings[K]) => {
    setError('');
    saveSetting(name, value).then(flash, (e) => setError((e as Error).message));
  };
  const row = (name: 'retakes' | 'leaderboard' | 'photos' | 'shuffleChoices' | 'games' | 'classGoal', title: string, text: string) => (
    <Switch on={settings[name]} onChange={(on) => change(name, on)} className="items-start p-5">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="mt-1 block text-sm text-neutral-400">{text}</span>
      </span>
    </Switch>
  );
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="max-w-2xl space-y-4">
      <section className="rounded-2xl bg-neutral-900 p-5">
        <h2 className="font-semibold">Туршилтын тест</h2>
        <p className="mt-1 text-sm text-neutral-400">Нэвтрэлгүй өгч үзэх тест. Дүн хадгалагдахгүй.</p>
        <select
          aria-label="Туршилтын тест"
          value={settings.trial}
          onChange={(e) => change('trial', e.target.value)}
          className="mt-3 w-full rounded-xl border border-neutral-700 bg-neutral-950 px-3 py-2.5 outline-none focus:border-blue-500 sm:w-auto"
        >
          <option value="">Туршилтгүй</option>
          {TESTS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </section>

      <section className="divide-y divide-neutral-800 overflow-hidden rounded-2xl bg-neutral-900">
        {row(
          'retakes',
          'Тестийг дахин өгөхийг зөвшөөрөх',
          'Унтраавал тест бүрийг долоо хоногт нэг л удаа өгнө.',
        )}
        {row(
          'leaderboard',
          'Leaderboard',
          'Долоо хоногийн эхний гурав медаль авна. Сурагч оноогоо тохиргооноосоо нууж болно.',
        )}
        {row(
          'photos',
          'Сурагчид өөрийн зураг тавихыг зөвшөөрөх',
          'Унтраавал зөвхөн бэлэн дүрс тавина. Тавьсан зураг нь нуугдана, устахгүй.',
        )}
        {row(
          'games',
          'Тоглоом',
          'Математикийн тоглоом, өдрийн сорил. Хичээлийн үеэр унтрааж болно.',
        )}
        {row(
          'classGoal',
          'Ангийн зорилго',
          'Дасгалаа хийсэн сурагч бүр ангидаа 1 өдөр нэмнэ. Анги нь хамтдаа хүрэл, мөнгө, алтанд хүрнэ.',
        )}
        {row(
          'shuffleChoices',
          'Хариултын сонголтыг холих',
          'Сонголтын дараалал сурагч бүрд өөр болно. Түлхүүр, дүн, анализ номын үсгээрээ хэвээр.',
        )}
        {pushLine && (
          <Switch on={!pushHidden} onChange={(on) => hidePushBar(!on)} className="items-start p-5">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Дээд талд мэдэгдлийн сануулга</span>
              <span className="mt-1 block text-sm text-neutral-400">Сайтын дээд талын мөр. Зөвхөн энэ төхөөрөмж дээр.</span>
            </span>
          </Switch>
        )}
      </section>

      {error && <p className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300">Хадгалж чадсангүй: {error}</p>}
      <SavedNote show={saved} />

      <SignInsSection />

      <section className="rounded-2xl bg-neutral-900 p-5">
        <h2 className="font-semibold">Долоо хоног бүр шинээр эхлэх</h2>
        <p className="mt-1 text-sm text-neutral-400">
          Дүн Баасан гараг бүрийн 24:00-д цэвэрлэгдэнэ. Бүртгэл, түлхүүр үлдэнэ. Дараагийнх хүртэл {untilReset()}.
        </p>
        <h3 className="mt-4 text-sm font-semibold">Энэ долоо хоногийн дүнг хадгалж авах</h3>
        <p className="mt-1 text-sm text-neutral-400">Бүх оролдлогыг Excel-д нээгддэг CSV файлаар татна.</p>
        <ReadyButton
          onClick={() => download(`batnab-dun-${today}.csv`, resultsCsv(data))}
          missing={!data.results.length && 'Энэ долоо хоногт дүн алга.'}
          className="mb-2 mt-3 flex items-center gap-2 rounded-full bg-blue-500 px-5 py-2 text-sm font-semibold text-black hover:bg-blue-400"
        >
          <Download size={16} /> CSV татах ({data.results.length})
        </ReadyButton>
      </section>

      <BackupSection />

      <section className="rounded-2xl bg-neutral-900 p-5 text-sm text-neutral-400">
        <h2 className="font-semibold text-neutral-100">Анхаарах зүйл</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Мартсан нууц үгийг сэргээх боломжгүй. Шинэ нэрээр бүртгээд хуучныг нь устгана.</li>
          <li>Сурагч нууц үгээ профайлаасаа сольж болно.</li>
          <li>Сурагч алдсан бодлогоо харна, зөв хариултыг нь зөвхөн багш харна.</li>
        </ul>
      </section>
    </div>
  );
}
