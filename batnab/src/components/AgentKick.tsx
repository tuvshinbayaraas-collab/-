import {useEffect, useState} from 'react';
import {startAgent} from '../lib/agents';
import {useLive} from '../lib/live';

const KICK = 'batnab.agent.kick';
const RECENT = 5 * 60_000;
const EVERY = 10 * 60_000;

/**
 * For the teacher: a student's essay or vocabulary review waits for the agent (agentWaiting), and GitHub's schedule
 * comes only a few times a day, so the teacher's open site starts the agent with the teacher's key (lib/agents
 * startAgent). Not while a run was seen in the last 5 minutes (it takes the next one itself), at most once in 10
 * minutes from this device.
 */
export default function AgentKick() {
  const waiting = useLive('agentWaiting', (v) => Object.values((v ?? {}) as Record<string, unknown>).some((n) => typeof n === 'number'));
  const seen = useLive('agentRunner/lastSeen', (v) => (typeof v === 'number' ? v : 0));
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, [waiting]);
  useEffect(() => {
    if (!waiting || seen === null) return;
    const now = Date.now();
    if (now - seen < RECENT) return;
    try {
      if (now - Number(localStorage.getItem(KICK) || 0) < EVERY) return;
      localStorage.setItem(KICK, String(now));
    } catch {
      return;
    }
    void startAgent();
  }, [waiting, seen, tick]);
  return null;
}
