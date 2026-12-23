import {ChartSpline, DraftingCompass, Scale, Spade, Target, Zap, type LucideProps} from 'lucide-react';
import type {GameId} from '../lib/games';

const ICONS = {sprint: Zap, g24: Spade, graph: ChartSpline, tf: Scale, ees: Target, angle: DraftingCompass} satisfies Record<GameId, unknown>;

/** A game's line icon, wherever the game is marked. */
export default function GameIcon({game, ...props}: {game: GameId} & LucideProps) {
  const Icon = ICONS[game];
  return <Icon aria-hidden {...props} />;
}
