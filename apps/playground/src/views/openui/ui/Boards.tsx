import '../lib/disableDevtools';

import {
  createComponentImplementation,
  type ReactCatalogComponent,
  useA2uiSurface,
  useSignalValue,
} from '@a2ui/react';
import { Catalog } from '@a2ui/web_core';
import {
  createLibrary,
  defineComponent,
  Renderer,
  useIsStreaming,
  useTriggerAction,
} from '@openuidev/react-lang';
import { createContext, use, useCallback, useEffect, useId } from 'react';
import { z } from 'zod/v4';

import {
  BoardSchema,
  CATALOG_ID,
  type Engine,
  posts,
  PostSchema,
} from '../model/inputs';
import styles from './OpenuiView.module.css';

interface BoardState {
  engine: Engine;
  expanded?: number;
  done: boolean;
  fail: (engine: Engine) => void;
  onCommit: (engine: Engine, id: number) => void;
}

/** 두 SDK에서 만든 글에 동일한 표시 기준과 본문 동작을 적용한다. */
export const BoardContext = createContext<BoardState | null>(null);

function useBoard() {
  const board = use(BoardContext);
  if (!board) throw new Error('게시판을 찾을 수 없습니다.');
  return board;
}

function InvalidInput() {
  const { fail, engine } = useBoard();
  useEffect(() => fail(engine), [engine, fail]);
  return null;
}

interface PostProps {
  post: z.infer<typeof PostSchema>;
  toggle: () => void;
}

function Post({ post, toggle }: PostProps) {
  const { done, onCommit, engine, expanded } = useBoard();
  const bodyId = useId();
  const open = expanded === post.id;
  const record = useCallback(
    (button: HTMLButtonElement | null) => {
      if (button && (done || post.id !== posts.length))
        onCommit(engine, post.id);
    },
    [done, engine, onCommit, post.id]
  );
  return (
    <li className={styles.post}>
      <button
        ref={record}
        type="button"
        disabled={!done}
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={toggle}
      >
        <span className={styles.category}>{post.category}</span>
        {post.title}
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 18 18"
          fill="none"
        >
          <path
            d="m4 7 5 5 5-5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <p id={bodyId} hidden={!open}>
        {post.body}
      </p>
    </li>
  );
}

const post = defineComponent({
  name: 'Post',
  description: '제목을 눌러 본문을 펼치는 글',
  props: PostSchema,
  component: function OpenuiPost({ props }) {
    const send = useTriggerAction();
    const streaming = useIsStreaming();
    const result = PostSchema.safeParse(props);
    if (!result.success) return streaming ? null : <InvalidInput />;
    const { id, action } = result.data;
    return (
      <Post
        post={result.data}
        toggle={() => send('', undefined, { type: action, params: { id } })}
      />
    );
  },
});

const board = defineComponent({
  name: 'Board',
  description: '공지와 게시글 목록',
  props: z.strictObject({ posts: z.array(post.ref) }),
  component: ({ props, renderNode }) => <ul>{renderNode(props.posts)}</ul>,
});
const library = createLibrary({ root: 'Board', components: [board, post] });

interface OpenuiBoardProps {
  text: string;
  onAction: (engine: Engine, event: unknown) => void;
}

/** 누적된 원문을 SDK의 스트리밍 파서에 전달한다. */
export function OpenuiBoard({ text, onAction }: OpenuiBoardProps) {
  const { done, fail } = useBoard();
  return (
    <Renderer
      library={library}
      response={text}
      isStreaming={!done}
      publishObservability={false}
      onAction={event => onAction('OpenUI', event)}
      onError={errors => {
        if (errors.length > 0) fail('OpenUI');
      }}
    />
  );
}

const RowsSchema = z.array(PostSchema).max(posts.length);

const implementation = createComponentImplementation(
  { name: 'Board', schema: BoardSchema },
  function A2uiBoard({ props }) {
    const surface = useA2uiSurface();
    if (!surface) throw new Error('A2UI 게시판을 찾을 수 없습니다.');
    const { path } = BoardSchema.parse(props);
    const value = useSignalValue(surface.dataModel.getSignal(path));
    const rows = RowsSchema.safeParse(value ?? []);
    if (!rows.success) return <InvalidInput />;
    return (
      <ul>
        {rows.data.map(row => (
          <Post
            key={row.id}
            post={row}
            toggle={() =>
              surface.dispatchAction(
                { event: { name: row.action, context: { id: row.id } } },
                'root'
              )
            }
          />
        ))}
      </ul>
    );
  }
);

/** A2UI의 게시판 구현만 등록한 카탈로그다. */
export const catalog = new Catalog<ReactCatalogComponent>(CATALOG_ID, '1.0', [
  implementation,
]);
