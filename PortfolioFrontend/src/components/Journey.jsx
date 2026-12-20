import { useState } from "react";

export default function Journey({ journey, education }) {
  const [activeIndex, setActiveIndex] = useState(journey.length - 1);
  const activeItem = journey[activeIndex];

  return (
    <section className="section journey-section" id="journey">
      <div className="section-heading">
        <p className="eyebrow">Journey</p>
        <h2>Career timeline</h2>
      </div>
      <div className="tab-row">
        {journey.map((item, index) => (
          <button className={index === activeIndex ? "active" : ""} key={item.label} onClick={() => setActiveIndex(index)}>
            {item.label}
          </button>
        ))}
      </div>
      <article className="journey-card">
        <p className="eyebrow">{activeItem.period}</p>
        <h3>{activeItem.title}</h3>
        <p>{activeItem.detail}</p>
        <div className="education-note">
          <strong>{education.degree}</strong>
          <span>{education.institute}</span>
          <span>{education.period}</span>
        </div>
      </article>
    </section>
  );
}
