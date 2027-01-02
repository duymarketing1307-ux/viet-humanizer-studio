import { Fragment, useMemo } from 'react';
import { parseMarkdownBlocks, type InlineToken } from '../engine/richFormat';

function InlineRuns({ tokens }: { tokens: InlineToken[] }) {
  return (
    <>
      {tokens.map((tok, idx) => {
        switch (tok.type) {
          case 'boldItalic':
            return (
              <strong key={idx}>
                <em>{tok.text}</em>
              </strong>
            );
          case 'bold':
            return <strong key={idx}>{tok.text}</strong>;
          case 'italic':
            return <em key={idx}>{tok.text}</em>;
          case 'code':
            return <code key={idx}>{tok.text}</code>;
          case 'link':
            return (
              <a key={idx} href={tok.url} target="_blank" rel="noopener noreferrer">
                {tok.text}
              </a>
            );
          default:
            return <Fragment key={idx}>{tok.text}</Fragment>;
        }
      })}
    </>
  );
}

interface FormattedArticleProps {
  markdown: string;
  fallbackH1?: string;
  className?: string;
  /** Renders `# H1` as a styled title block so pages that already have a top `<h1>` preserve strict single-H1 HTML semantics. */
  renderH1AsTitleDiv?: boolean;
}

/**
 * Pure React semantic renderer for Markdown articles (H1–H6, lists, tables, blockquotes, links, bold/italic).
 * Zero `dangerouslySetInnerHTML` — completely XSS-safe and cleanly copy-selectable into Word / Google Docs.
 */
export default function FormattedArticle({
  markdown,
  fallbackH1,
  className,
  renderH1AsTitleDiv = false,
}: FormattedArticleProps) {
  const blocks = useMemo(() => parseMarkdownBlocks(markdown, { fallbackH1 }), [markdown, fallbackH1]);

  return (
    <div className={className ? `formatted-article ${className}` : 'formatted-article'}>
      {blocks.map((block, idx) => {
        switch (block.type) {
          case 'heading': {
            const inner = <InlineRuns tokens={block.tokens} />;
            if (block.level === 1) {
              return renderH1AsTitleDiv ? (
                <div key={idx} className="formatted-article-h1">
                  {inner}
                </div>
              ) : (
                <h1 key={idx}>{inner}</h1>
              );
            }
            if (block.level === 2) return <h2 key={idx}>{inner}</h2>;
            if (block.level === 3) return <h3 key={idx}>{inner}</h3>;
            if (block.level === 4) return <h4 key={idx}>{inner}</h4>;
            if (block.level === 5) return <h5 key={idx}>{inner}</h5>;
            return <h6 key={idx}>{inner}</h6>;
          }
          case 'paragraph':
            return (
              <p key={idx}>
                <InlineRuns tokens={block.tokens} />
              </p>
            );
          case 'bulletList':
            return (
              <ul key={idx}>
                {block.items.map((item, j) => (
                  <li key={j} style={item.level ? { marginLeft: item.level * 18 } : undefined}>
                    <InlineRuns tokens={item.tokens} />
                  </li>
                ))}
              </ul>
            );
          case 'orderedList':
            return (
              <ol key={idx}>
                {block.items.map((item, j) => (
                  <li key={j} style={item.level ? { marginLeft: item.level * 18 } : undefined}>
                    <InlineRuns tokens={item.tokens} />
                  </li>
                ))}
              </ol>
            );
          case 'table':
            return (
              <div key={idx} className="formatted-table-wrap">
                <table>
                  <thead>
                    <tr>
                      {block.headers.map((cell, cIdx) => (
                        <th key={cIdx}>
                          <InlineRuns tokens={cell} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx}>
                            <InlineRuns tokens={cell} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'blockquote':
            return (
              <blockquote key={idx}>
                {block.paragraphs.map((p, pIdx) => (
                  <p key={pIdx}>
                    <InlineRuns tokens={p} />
                  </p>
                ))}
              </blockquote>
            );
          case 'hr':
            return <hr key={idx} />;
        }
      })}
    </div>
  );
}
