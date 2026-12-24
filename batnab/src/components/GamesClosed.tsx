import {Gamepad2} from 'lucide-react';
import {Link} from '../lib/router';
import {CenterNote} from './Notices';

/** To students while the teacher keeps the games shut. (Apart from pages/Games, so a game doesn't load that page for it.) */
export default function GamesClosed() {
  return (
    <CenterNote icon={<Gamepad2 size={28} />} title="Тоглоом түр хаалттай">
      <p className="text-sm text-neutral-400">Багш нээхээр тоглож болно.</p>
      <Link href="/" className="mt-3 inline-block text-blue-400 hover:underline">
        Нүүр хуудас руу
      </Link>
    </CenterNote>
  );
}
