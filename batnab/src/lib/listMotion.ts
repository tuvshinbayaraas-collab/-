// Lists whose rows come and go (the bell's notes, the duels): a new row fades in, a removed one fades out and the
// rest slide into place, instead of jumping (@formkit/auto-animate: transform and opacity, ~3.6 KB; nothing moves when
// the phone asks for less motion). Put the ref on the list itself, which should stay rendered while it empties.
import {useAutoAnimate} from '@formkit/auto-animate/react';

export const useListMotion = <T extends HTMLElement>() => useAutoAnimate<T>({duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)'})[0];
