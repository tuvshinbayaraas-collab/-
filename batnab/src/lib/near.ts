import {useEffect, useState, type RefObject} from 'react';

/** Whether it has come near the screen, also inside a part that scrolls by itself. Once true it stays so. */
export function useNear(ref: RefObject<Element | null>) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!ref.current || near) return;
    // (`scrollMargin`: the same for the parts that scroll; a browser without it waits until it shows there.)
    const io = new IntersectionObserver((all) => all.some((x) => x.isIntersecting) && setNear(true), {rootMargin: '200px', scrollMargin: '200px'} as IntersectionObserverInit);
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref, near]);
  return near;
}
