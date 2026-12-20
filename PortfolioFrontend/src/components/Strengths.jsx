import { Gauge, Rocket, Server, Users } from "lucide-react";

const icons = [Server, Gauge, Rocket, Users];

// Highlights can be written as "Title: detail". Without a colon the whole text is the detail.
function splitHighlight(text) {
  const index = text.indexOf(": ");
  if (index === -1) return { title: "", detail: text };
  return { title: text.slice(0, index), detail: text.slice(index + 2) };
}

export default function Strengths({ highlights = [] }) {
  return (
    <section className="section" id="why-me">
      <div className="section-heading">
        <p className="eyebrow">Why hire me</p>
        <h2>What I bring to your team</h2>
      </div>
      <div className="strength-grid">
        {highlights.map((highlight, index) => {
          const Icon = icons[index % icons.length];
          const { title, detail } = splitHighlight(highlight);
          return (
            <article className="strength-card" key={highlight}>
              <span className="icon-badge">
                <Icon size={22} />
              </span>
              {title && <h3>{title}</h3>}
              <p>{detail}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}
