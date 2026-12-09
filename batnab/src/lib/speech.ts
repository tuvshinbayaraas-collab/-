// English said aloud by the device's own voice (the browser's speechSynthesis): nothing downloaded, nothing to pay.
import {useEffect, useState} from 'react';

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
const englishVoices = () => (canSpeak() ? speechSynthesis.getVoices().filter((v) => /^en([-_]|$)/i.test(v.lang)) : []);

/** `text` said in English (slowly when asked). False when the device can't speak. */
export function speak(text: string, slow = false) {
  if (!canSpeak()) return false;
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    const vs = englishVoices();
    const best = vs.find((v) => /en[-_]US/i.test(v.lang) && v.localService) ?? vs.find((v) => /en[-_]US/i.test(v.lang)) ?? vs[0];
    try {
      if (best) u.voice = best;
    } catch {
      // the device's own voice then
    }
    u.rate = slow ? 0.6 : 0.9;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    return true;
  } catch {
    return false;
  }
}

/** Whether the device has an English voice (the list can come a moment after the page opens). */
export function useEnglishVoice() {
  const [has, setHas] = useState(() => englishVoices().length > 0);
  useEffect(() => {
    if (!canSpeak()) return;
    const check = () => setHas(englishVoices().length > 0);
    check();
    speechSynthesis.addEventListener('voiceschanged', check);
    return () => speechSynthesis.removeEventListener('voiceschanged', check);
  }, []);
  return has;
}
