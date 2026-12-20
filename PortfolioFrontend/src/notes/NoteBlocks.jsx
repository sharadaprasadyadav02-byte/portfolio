import { Lightbulb, MessageSquareQuote, TriangleAlert } from "lucide-react";

export function slugify(text = "") {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// Supports `code` and **bold** inside plain text.
export function Inline({ text }) {
  const parts = String(text).split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 1) {
      return <code key={i}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 3) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

const NOTE_STYLE = {
  interview: { icon: MessageSquareQuote, className: "is-interview", label: "Interview angle" },
  tip: { icon: Lightbulb, className: "is-tip", label: "From production" },
  warn: { icon: TriangleAlert, className: "is-warn", label: "Watch out" },
};

function Block({ block }) {
  const [type, a, b] = block;
  switch (type) {
    case "h":
      return <h2 id={slugify(a)}>{a}</h2>;
    case "h3":
      return <h3>{a}</h3>;
    case "p":
      return (
        <p>
          <Inline text={a} />
        </p>
      );
    case "ul":
    case "ol": {
      const Tag = type;
      return (
        <Tag>
          {a.map((item, i) => (
            <li key={i}>
              <Inline text={item} />
            </li>
          ))}
        </Tag>
      );
    }
    case "code":
      return (
        <figure className="note-code">
          <figcaption>{a}</figcaption>
          <pre>
            <code>{b.replace(/^\n/, "").replace(/\s+$/, "")}</code>
          </pre>
        </figure>
      );
    case "table":
      return (
        <div className="note-table">
          <table>
            <thead>
              <tr>
                {a.map((cell, i) => (
                  <th key={i}>{cell}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>
                      <Inline text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "flow":
      return (
        <ol className="note-flow" aria-label="Flow">
          {a.map((step, i) => (
            <li key={i}>
              <Inline text={step} />
            </li>
          ))}
        </ol>
      );
    case "interview":
    case "tip":
    case "warn": {
      const style = NOTE_STYLE[type];
      const Icon = style.icon;
      const items = Array.isArray(a) ? a : [a];
      return (
        <aside className={`note-callout ${style.className}`}>
          <p className="note-callout-title">
            <Icon size={16} /> {style.label}
          </p>
          {items.length === 1 ? (
            <p>
              <Inline text={items[0]} />
            </p>
          ) : (
            <ul>
              {items.map((item, i) => (
                <li key={i}>
                  <Inline text={item} />
                </li>
              ))}
            </ul>
          )}
        </aside>
      );
    }
    default:
      return null;
  }
}

export default function NoteBlocks({ body }) {
  return body.map((block, i) => <Block key={i} block={block} />);
}
