import {Gamepad2} from 'lucide-react';
import {CenterNote} from './Notices';

/** To students while the teacher keeps the games shut. (Apart from pages/Games, so a game doesn't load that page for it.) */
export default function GamesClosed() {
  return (
    <CenterNote icon={<Gamepad2 size={36} />} title="Тоглоом түр хаалттай" href="/" go="Нүүр хуудас">
      <p>Багш нээхээр тоглож болно.</p>
    </CenterNote>
  );
}
