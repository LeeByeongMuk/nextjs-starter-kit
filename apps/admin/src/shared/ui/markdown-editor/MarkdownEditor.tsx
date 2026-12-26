import {
  Bold,
  Code,
  Eye,
  EyeOff,
  Heading2,
  Italic,
  List,
  Quote,
} from 'lucide-react';
import { type Ref, useId, useRef, useState } from 'react';

import { formatSelection } from './formatSelection';
import MarkdownPreview from './MarkdownPreview';

const formats = [
  ['heading', '소제목', Heading2],
  ['bold', '굵게', Bold],
  ['italic', '기울임', Italic],
  ['quote', '인용', Quote],
  ['list', '목록', List],
  ['code', '인라인 코드', Code],
] as const;

interface MarkdownEditorProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  name?: string;
  ref?: Ref<HTMLTextAreaElement>;
  errorId?: string;
  readOnly?: boolean;
}

/** 문자열을 주고받는 마크다운 편집기. 외부 폼의 ref는 본문 입력에 연결한다. */
export default function MarkdownEditor({
  label,
  value,
  onChange,
  onBlur,
  name,
  ref,
  errorId,
  readOnly,
}: MarkdownEditorProps) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const id = useId();
  const [preview, setPreview] = useState(false);
  const PreviewIcon = preview ? EyeOff : Eye;

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-2">
        <label className="text-sm font-semibold" htmlFor={id}>
          {label}
        </label>
        <button
          type="button"
          aria-expanded={preview}
          aria-controls={id + '-preview'}
          onClick={() => setPreview(!preview)}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent hover:text-accent-hover"
        >
          <PreviewIcon aria-hidden size={17} />
          {preview ? '미리보기 닫기' : '미리보기'}
        </button>
      </div>
      <div
        className="rounded border border-line bg-surface"
        aria-invalid={!!errorId}
      >
        <div
          className="flex flex-wrap items-center border-b border-line px-1 py-1"
          role="group"
          aria-label="마크다운 서식"
        >
          {formats.map(([format, title, Icon]) => (
            <button
              key={format}
              type="button"
              title={title}
              aria-label={title}
              disabled={readOnly}
              className="grid size-11 place-items-center rounded text-muted hover:bg-accent-soft hover:text-accent focus-visible:-outline-offset-2"
              onClick={() => {
                const input = textarea.current;
                if (!input) return;
                input.focus();
                formatSelection(input, format);
                onChange(input.value);
              }}
            >
              <Icon aria-hidden size={18} />
            </button>
          ))}
        </div>
        <div className={preview ? 'grid sm:grid-cols-2' : ''}>
          <textarea
            id={id}
            name={name}
            readOnly={readOnly}
            ref={node => {
              textarea.current = node;
              if (typeof ref === 'function') return ref(node);
              if (ref) ref.current = node;
            }}
            rows={10}
            className="block min-h-52 w-full min-w-0 resize-y rounded-b border-0 bg-surface p-4 text-base leading-[1.9] text-ink caret-accent placeholder:text-muted focus-visible:-outline-offset-2 sm:text-[17px]"
            value={value}
            onBlur={onBlur}
            onChange={event => onChange(event.target.value)}
            aria-invalid={!!errorId}
            aria-describedby={errorId}
            placeholder="마크다운으로 내용을 작성하세요."
          />
          <section
            id={id + '-preview'}
            aria-label="미리보기"
            hidden={!preview}
            className="max-h-96 min-w-0 overflow-auto border-t border-line p-4 sm:border-t-0 sm:border-s"
          >
            {preview &&
              (value.trim() ? (
                <MarkdownPreview value={value} />
              ) : (
                <p className="text-muted">본문을 입력하면 여기에 표시됩니다.</p>
              ))}
          </section>
        </div>
      </div>
    </div>
  );
}
