import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownPreviewProps {
  value: string;
}

/** 원시 HTML은 텍스트로, 이미지는 대체 문구로 표시한다. */
export default function MarkdownPreview({ value }: MarkdownPreviewProps) {
  return (
    <div className="min-w-0 space-y-4 text-base leading-[1.9] wrap-anywhere sm:text-[17px] [&_blockquote]:border-s [&_blockquote]:border-line [&_blockquote]:ps-4 [&_blockquote]:text-muted [&_code]:rounded [&_code]:bg-paper [&_code]:px-1 [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-lg [&_h3]:font-semibold [&_h4]:font-semibold [&_hr]:border-line [&_ol]:list-decimal [&_ol]:ps-6 [&_pre]:overflow-auto [&_pre]:rounded [&_pre]:bg-paper [&_pre]:p-3 [&_td]:border [&_td]:border-line [&_td]:p-2 [&_th]:border [&_th]:border-line [&_th]:bg-paper [&_th]:p-2 [&_ul]:list-disc [&_ul]:ps-6">
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <h2>{children}</h2>,
          img: ({ alt }) => <span>{alt || '이미지'}</span>,
          a: ({ href, children }) =>
            href && /^https?:\/\//i.test(href) ? (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent underline underline-offset-4"
              >
                {children}
              </a>
            ) : (
              <>{children}</>
            ),
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {value}
      </Markdown>
    </div>
  );
}
