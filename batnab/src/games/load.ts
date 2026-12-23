// The games' code, loaded when first played (the pages of a game and of a duel).
import {lazy} from 'react';
import type {GameId} from '../lib/games';

export const LOAD = {
  sprint: () => import('./Sprint'),
  g24: () => import('./Make24'),
  graph: () => import('./GraphGuess'),
  tf: () => import('./TrueFalse'),
  ees: () => import('./Ees'),
  angle: () => import('./AngleFind'),
} satisfies Record<GameId, unknown>;
export const GAME = {sprint: lazy(LOAD.sprint), g24: lazy(LOAD.g24), graph: lazy(LOAD.graph), tf: lazy(LOAD.tf), ees: lazy(LOAD.ees), angle: lazy(LOAD.angle)};
