import type {
  BlockProps,
  BoardBlock,
  BoardLayout,
} from '@frontend-kit/core/board';
import type { Config, Data } from '@puckeditor/core';

type Blocks = {
  [Kind in BoardBlock['kind']]: Omit<BlockProps<Kind>, 'kind' | 'id'>;
};
type Root = Pick<BoardLayout, 'title'>;

/** Puck이 편집할 수 있는 블록별 필드와 페이지 제목 */
export type BoardConfig = Config<Blocks, Root>;

/** 편집기 내부의 root 등 예약된 식별자와 저장된 id를 분리한다. */
export function editorData({ title, blocks }: BoardLayout) {
  return {
    root: { props: { title } },
    content: blocks.map(({ kind, ...props }) => ({
      type: kind,
      props: { ...props, id: `block-${props.id}` },
    })),
  };
}

/** 임시로 비운 필드도 그대로 넘겨 저장 전에 상위 화면에서 검증한다. */
export function boardLayout({
  root,
  content,
}: Data<Blocks, Root>): BoardLayout {
  return {
    title: root.props?.title ?? '',
    blocks: content.map(({ type, props }): BoardBlock => {
      const id = props.id.replace(/^block-/, '');
      switch (type) {
        case 'banner':
          return {
            id,
            kind: type,
            heading: props.heading,
            body: props.body,
            tone: props.tone,
          };
        case 'notices':
          return { id, kind: type, heading: props.heading, count: props.count };
        case 'text':
          return { id, kind: type, heading: props.heading, body: props.body };
        case 'link':
          return {
            id,
            kind: type,
            label: props.label,
            destination: props.destination,
          };
      }
    }),
  };
}
