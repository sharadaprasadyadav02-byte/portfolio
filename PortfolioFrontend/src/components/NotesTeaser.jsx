import { ArrowRight, Boxes, Cloud, Coffee, Database } from "lucide-react";
import { noteTabs } from "../notes/meta.js";

const ICONS = { java: Coffee, data: Database, design: Boxes, cloud: Cloud };

export default function NotesTeaser() {
  return (
    <section className="section section-soft" id="notes">
      <div className="section-heading">
        <p className="eyebrow">Engineering notes</p>
        <h2>Deep-dive notes I keep while I build</h2>
        <p className="section-intro">
          How things work inside, the trade-offs, and the production mistakes I have learned from. Pick a topic.
        </p>
      </div>
      <div className="notes-teaser-grid">
        {noteTabs.map((tab) => {
          const Icon = ICONS[tab.id];
          return (
            <a className="notes-teaser-card" href={`/notes#${tab.id}`} key={tab.id}>
              <span className="notes-teaser-icon">
                <Icon size={20} />
              </span>
              <h3>{tab.label}</h3>
              <p>{tab.blurb}</p>
              <div className="tag-list">
                {tab.topics.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
              <span className="text-link">
                Read notes <ArrowRight size={14} />
              </span>
            </a>
          );
        })}
      </div>
    </section>
  );
}
