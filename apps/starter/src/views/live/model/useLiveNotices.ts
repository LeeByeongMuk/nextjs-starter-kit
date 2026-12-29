import type { NoticeSummary } from '@frontend-kit/core/notices';
import { useEffect, useRef, useState } from 'react';

import { LiveListResSchema } from '../api/types';

interface Feed {
  status: 'connecting' | 'connected' | 'retrying' | 'closed' | 'paused';
  items: NoticeSummary[];
}

/** 연결마다 최신 스냅샷으로 교체해 수정과 게시 취소를 함께 반영한다. */
export function useLiveNotices() {
  const [feed, setFeed] = useState<Feed>({ status: 'connecting', items: [] });
  const [session, setSession] = useState(1);
  const cursor = useRef('');

  useEffect(() => {
    if (!session) return;
    let source: EventSource;
    try {
      // 수동 재연결은 EventSource가 이전 연결의 Last-Event-ID를 보내지 않는다.
      source = new EventSource(
        cursor.current ? `/api/live?after=${cursor.current}` : '/api/live'
      );
    } catch {
      const failed = window.setTimeout(() => {
        setFeed({ status: 'closed', items: [] });
      }, 0);
      return () => window.clearTimeout(failed);
    }
    let previous = '';
    function retry() {
      previous = '';
      setFeed({
        status:
          source.readyState === EventSource.CLOSED ? 'closed' : 'retrying',
        items: [],
      });
    }

    source.onerror = retry;
    source.onmessage = event => {
      try {
        if (previous === event.data) return;
        const { items } = LiveListResSchema.parse(JSON.parse(event.data));
        if (/^[1-9]\d{0,8}$/.test(event.lastEventId))
          cursor.current = event.lastEventId;
        previous = event.data;
        setFeed({ status: 'connected', items });
      } catch {
        retry();
      }
    };

    return () => {
      source.onmessage = null;
      source.onerror = null;
      source.close();
    };
  }, [session]);

  const stopped = feed.status === 'paused' || feed.status === 'closed';
  function toggle() {
    setSession(current => (stopped ? current + 1 : 0));
    setFeed({ status: stopped ? 'connecting' : 'paused', items: [] });
  }

  return { ...feed, stopped, toggle };
}
