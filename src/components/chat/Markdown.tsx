import { Fragment, type ReactNode } from "react";

/**
 * Small, safe Markdown renderer for model replies. It builds React elements
 * (no innerHTML), so the content cannot inject markup. Supports headings,
 * lists, quotes, fenced code, inline code, bold, italic and links.
 */
export function Markdown({ text }: { text: string }) {
  return <div className="md">{renderBlocks(text)}</div>;
}

function renderBlocks(text: string): ReactNode[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block (an unclosed fence while streaming runs to the end).
    const fence = line.match(/^\s*```(\S*)/);
    if (fence) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) code.push(lines[i++]);
      i++;
      blocks.push(
        <pre key={blocks.length}>
          <code data-lang={fence[1] || undefined}>{code.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    if (!line.trim()) {
      i++;
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const content = renderInline(heading[2]);
      blocks.push(
        level === 1 ? <h1 key={blocks.length}>{content}</h1>
        : level === 2 ? <h2 key={blocks.length}>{content}</h2>
        : level === 3 ? <h3 key={blocks.length}>{content}</h3>
        : <h4 key={blocks.length}>{content}</h4>,
      );
      i++;
      continue;
    }

    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      blocks.push(<hr key={blocks.length} />);
      i++;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) quote.push(lines[i++].replace(/^\s*>\s?/, ""));
      blocks.push(<blockquote key={blocks.length}>{renderBlocks(quote.join("\n"))}</blockquote>);
      continue;
    }

    const listMatch = line.match(/^\s*([-*+]|\d+[.)])\s+/);
    if (listMatch) {
      const ordered = /\d/.test(listMatch[1]);
      const items: string[] = [];
      while (i < lines.length) {
        const item = lines[i].match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
        if (item && /\d/.test(item[1]) === ordered) {
          items.push(item[2]);
          i++;
        } else if (items.length && /^\s{2,}\S/.test(lines[i])) {
          items[items.length - 1] += "\n" + lines[i++].trim();
        } else break;
      }
      const children = items.map((item, k) => <li key={k}>{renderInline(item)}</li>);
      blocks.push(ordered ? <ol key={blocks.length}>{children}</ol> : <ul key={blocks.length}>{children}</ul>);
      continue;
    }

    // Paragraph: consecutive non-special lines.
    const paragraph: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*(```|#{1,4}\s|>|[-*+]\s|\d+[.)]\s)/.test(lines[i])
    ) {
      paragraph.push(lines[i++]);
    }
    if (!paragraph.length) paragraph.push(lines[i++]);
    blocks.push(<p key={blocks.length}>{renderInline(paragraph.join("\n"))}</p>);
  }
  return blocks;
}

const INLINE = /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_|\[[^\]\n]+\]\([^)\s]+\))/g;

function renderInline(text: string): ReactNode[] {
  const parts = text.split(INLINE);
  return parts.map((part, k) => {
    if (!part) return null;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) return <code key={k}>{part.slice(1, -1)}</code>;
    if ((part.startsWith("**") || part.startsWith("__")) && part.length > 4) {
      return <strong key={k}>{part.slice(2, -2)}</strong>;
    }
    if ((part.startsWith("*") || part.startsWith("_")) && part.length > 2 && part.at(-1) === part[0]) {
      return <em key={k}>{part.slice(1, -1)}</em>;
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link) {
      const href = /^https?:\/\//i.test(link[2]) ? link[2] : undefined; // only http(s) links
      return href ? (
        <a key={k} href={href} target="_blank" rel="noopener noreferrer nofollow">
          {link[1]}
        </a>
      ) : (
        <Fragment key={k}>{link[1]}</Fragment>
      );
    }
    return withBreaks(part, k);
  });
}

function withBreaks(text: string, key: number): ReactNode {
  const lines = text.split("\n");
  return (
    <Fragment key={key}>
      {lines.map((line, k) => (
        <Fragment key={k}>
          {k > 0 && <br />}
          {line}
        </Fragment>
      ))}
    </Fragment>
  );
}
