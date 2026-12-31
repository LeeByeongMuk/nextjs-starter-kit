import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { createSession } from '../api/agent';
import type { Decision } from '../api/types';
import type { DraftFormInput } from './form';
import {
  getSnapshot,
  readDrafts,
  type SavedDraft,
  saveDraft,
  subscribe,
} from './storage';

type Session = ReturnType<typeof createSession>;
type Phase =
  | { name: 'idle' | 'running' | 'stopped' | 'saved' | 'rejected' }
  | { name: 'failed'; reason?: ReturnType<Session['issue']> | 'simulated' }
  | { name: 'review' | 'deciding'; interruptId: string; draft: DraftFormInput }
  | { name: 'unsaved'; entry: SavedDraft }
  | { name: 'discarded' };

/** 중단·화면 이탈 후 도착한 이벤트를 버리고 명시적인 승인만 저장한다. */
export default function useAssistant(local = false) {
  const current = useRef<Session | null>(null);
  const pending = useRef<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const [step, setStep] = useState('');
  const [events, setEvents] = useState<string[]>([]);
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => null);
  const saved = useMemo(() => readDrafts(snapshot) ?? [], [snapshot]);

  useEffect(() => {
    return () => {
      const session = current.current;
      current.current = null;
      pending.current = null;
      session?.abort();
    };
  }, []);

  async function start(post: number, fail: boolean) {
    if (current.current || phase.name === 'unsaved') return;
    const session = createSession(
      event => {
        if (session === current.current) setEvents(list => [...list, event]);
      },
      name => {
        if (session === current.current) setStep(name);
      },
      local
    );
    current.current = session;
    setEvents([]);
    setStep('');
    setPhase({ name: 'running' });
    try {
      const { interruptId, draft } = await session.request(post, fail);
      if (current.current !== session) return;
      pending.current = interruptId;
      setPhase({ name: 'review', interruptId, draft });
    } catch {
      if (current.current !== session) return;
      current.current = null;
      setPhase({
        name: 'failed',
        reason: fail ? 'simulated' : session.issue(),
      });
    }
  }

  function stop() {
    const session = current.current;
    current.current = null;
    pending.current = null;
    session?.abort();
    setPhase({ name: 'stopped' });
  }

  function store(entry: SavedDraft) {
    try {
      saveDraft(entry);
      setPhase({ name: 'saved' });
    } catch {
      setPhase({ name: 'unsaved', entry });
    }
  }

  async function decide(payload: Decision) {
    const session = current.current;
    if (
      !session ||
      phase.name !== 'review' ||
      pending.current !== phase.interruptId
    )
      return;
    pending.current = null;
    setPhase({ ...phase, name: 'deciding' });
    try {
      await session.decide(phase.interruptId, payload);
      if (current.current !== session) return;
      current.current = null;
      if (payload.approved)
        store({ id: phase.interruptId, draft: payload.draft });
      else setPhase({ name: 'rejected' });
    } catch {
      if (current.current !== session) return;
      current.current = null;
      setPhase({ name: 'failed' });
    }
  }

  return {
    phase,
    step,
    events,
    saved,
    start,
    stop,
    decide,
    discard: () => {
      if (phase.name === 'unsaved') setPhase({ name: 'discarded' });
    },
    retrySave: () => {
      if (phase.name === 'unsaved') store(phase.entry);
    },
  };
}
