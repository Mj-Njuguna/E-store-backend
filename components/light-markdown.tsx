import { Fragment, type ReactNode } from "react";

/**
 * The small markdown the Help pages use: "## " and "### " headings, "- " or
 * "* " lists, "1. " steps, blank-line paragraphs, **bold** and
 * [text](https://…) links (https, mailto and tel only). Built as React
 * elements, never raw HTML, so owner text can't inject markup.
 * The storefront has the same parser (lib/light-markdown.jsx): keep them in step.
 */
type Block =
  | { kind: "h2" | "h3" | "p"; text: string }
  | { kind: "ul" | "ol"; items: string[] };

export const parseBlocks = (source: string): Block[] => {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: "p", text: para.join(" ") });
    para = [];
  };
  for (const raw of source.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const h = /^(#{2,3})\s+(.*)$/.exec(line);
    const ul = /^[-*]\s+(.*)$/.exec(line);
    const ol = /^\d+[.)]\s+(.*)$/.exec(line);
    if (h) { flush(); blocks.push({ kind: h[1].length === 2 ? "h2" : "h3", text: h[2] }); continue; }
    if (ul || ol) {
      flush();
      const kind = ul ? "ul" : "ol";
      const last = blocks[blocks.length - 1];
      const item = (ul ?? ol)![1];
      if (last && last.kind === kind) last.items.push(item);
      else blocks.push({ kind, items: [item] });
      continue;
    }
    para.push(line);
  }
  flush();
  return blocks;
};

const SAFE_HREF = /^(https:\/\/|mailto:|tel:)/i;

/** **bold** and [text](href) inside a line. */
const inline = (text: string): ReactNode[] => {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={m.index}>{m[1]}</strong>);
    else if (SAFE_HREF.test(m[3])) out.push(<a key={m.index} href={m[3]} className="underline underline-offset-4">{m[2]}</a>);
    else out.push(m[2]);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
};

export const LightMarkdown = ({ text }: { text: string }) => (
  <>
    {parseBlocks(text).map((b, i) => (
      <Fragment key={i}>
        {b.kind === "h2" && <h3 className="wide mt-5 text-lg font-black first:mt-0">{inline(b.text)}</h3>}
        {b.kind === "h3" && <h4 className="mt-4 font-bold first:mt-0">{inline(b.text)}</h4>}
        {b.kind === "p" && <p className="mt-3 first:mt-0">{inline(b.text)}</p>}
        {b.kind === "ul" && <ul className="mt-2 list-disc pl-5">{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ul>}
        {b.kind === "ol" && <ol className="mt-2 list-decimal pl-5">{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ol>}
      </Fragment>
    ))}
  </>
);
