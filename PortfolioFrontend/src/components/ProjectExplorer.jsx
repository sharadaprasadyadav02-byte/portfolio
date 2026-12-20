import { useMemo, useState } from "react";
import { Calendar, Check, Trophy, Users } from "lucide-react";

export default function ProjectExplorer({ projects = [] }) {
  const categories = useMemo(() => ["All", ...Array.from(new Set(projects.map((project) => project.category)))], [projects]);
  const [activeCategory, setActiveCategory] = useState("All");
  const filteredProjects = useMemo(
    () => projects.filter((project) => activeCategory === "All" || project.category === activeCategory),
    [activeCategory, projects]
  );
  const [activeId, setActiveId] = useState(projects[0]?.id);
  const activeProject = filteredProjects.find((project) => project.id === activeId) || filteredProjects[0] || projects[0];

  if (!activeProject) return null;

  const technologies = activeProject.technologiesUsed || activeProject.environment || [];
  const contributions = activeProject.personalContribution || activeProject.impact || [];

  function selectCategory(category) {
    setActiveCategory(category);
    const nextProject = projects.find((project) => category === "All" || project.category === category);
    setActiveId(nextProject?.id);
  }

  return (
    <section className="section" id="projects">
      <div className="section-heading">
        <p className="eyebrow">Projects</p>
        <h2>Work that shipped to production</h2>
        <p className="section-intro">{projects.length} enterprise projects. Pick one to see the problem, what I did and the result.</p>
      </div>
      <div className="chip-row" role="tablist" aria-label="Project categories">
        {categories.map((category) => (
          <button
            aria-selected={category === activeCategory}
            className={category === activeCategory ? "active" : ""}
            key={category}
            onClick={() => selectCategory(category)}
            role="tab"
            type="button"
          >
            {category}
          </button>
        ))}
      </div>
      <div className="project-layout">
        <aside className="project-list" aria-label="Project list">
          {filteredProjects.map((project) => (
            <button
              className={project.id === activeProject.id ? "active" : ""}
              key={project.id}
              onClick={() => setActiveId(project.id)}
              type="button"
            >
              <strong>{project.name}</strong>
              <span>
                {project.category} · {project.duration}
              </span>
            </button>
          ))}
        </aside>
        <article className="project-detail" key={activeProject.id}>
          <div className="project-title-row">
            <div>
              <p className="eyebrow">{activeProject.category}</p>
              <h3>{activeProject.name}</h3>
              <p className="project-summary">{activeProject.summary}</p>
            </div>
          </div>
          <div className="project-facts">
            <span>
              <Calendar size={15} /> {activeProject.duration}
            </span>
            <span>
              <Users size={15} /> Team of {activeProject.teamSize}
            </span>
            <span>{activeProject.role}</span>
          </div>

          <div className="result-box">
            <Trophy size={20} />
            <div>
              <small>Result</small>
              <p>{activeProject.businessResult || activeProject.summary}</p>
            </div>
          </div>

          <div className="project-answer-grid">
            <section>
              <h4>The challenge</h4>
              <p>{activeProject.problem || activeProject.summary}</p>
            </section>
            <section>
              <h4>What I did</h4>
              <ul className="check-list">
                {contributions.map((item) => (
                  <li key={item}>
                    <Check size={16} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          <div className="project-tech">
            <h4>Tech used</h4>
            <div className="tag-list">
              {technologies.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
