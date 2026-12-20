import { Cloud, Code, Database, Layout, ShieldCheck } from "lucide-react";

function iconFor(title = "") {
  const name = title.toLowerCase();
  if (name.includes("data")) return Database;
  if (name.includes("cloud") || name.includes("integration")) return Cloud;
  if (name.includes("front")) return Layout;
  if (name.includes("quality") || name.includes("tool") || name.includes("practice")) return ShieldCheck;
  return Code;
}

export default function Skills({ groups = [] }) {
  return (
    <section className="section section-soft" id="skills">
      <div className="section-heading">
        <p className="eyebrow">Skills</p>
        <h2>My technology stack</h2>
      </div>
      <div className="skill-grid">
        {groups.map((group) => {
          const Icon = iconFor(group.title);
          return (
            <article className="skill-card" key={group.title}>
              <div className="skill-card-head">
                <span className="icon-badge">
                  <Icon size={20} />
                </span>
                <h3>{group.title}</h3>
              </div>
              <div className="tag-list">
                {group.skills.map((skill) => (
                  <span key={skill}>{skill}</span>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
