import { Briefcase, GraduationCap, MapPin } from "lucide-react";

const fallbackWorkExperiences = [
  {
    companyName: "Binary Semantics Ltd.",
    location: "Gurugram, Haryana",
    role: "Java Backend Developer",
    joinedFrom: "Dec 2025",
    workedTill: "Present",
  },
  {
    companyName: "HCLTech Pvt. Ltd.",
    location: "Noida, Uttar Pradesh",
    role: "Technical Lead",
    joinedFrom: "Sep 2024",
    workedTill: "Sep 2025",
  },
  {
    companyName: "Cognizione Consulting & Solutions Pvt. Ltd.",
    location: "New Delhi",
    role: "Software Engineer",
    joinedFrom: "July 2021",
    workedTill: "Sep 2024",
  },
];

const monthIndex = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

function parseMonth(text = "") {
  const value = text.trim().toLowerCase();
  if (!value || value === "present" || value === "now" || value === "till date") {
    const now = new Date();
    return now.getFullYear() * 12 + now.getMonth();
  }
  const match = value.match(/([a-z]{3})[a-z]*\.?\s+(\d{4})/);
  if (!match || !(match[1] in monthIndex)) return null;
  return Number(match[2]) * 12 + monthIndex[match[1]];
}

function durationText(from, till) {
  const start = parseMonth(from);
  const end = parseMonth(till);
  if (start === null || end === null || end < start) return "";
  const months = end - start;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [];
  if (years) parts.push(`${years} yr${years > 1 ? "s" : ""}`);
  if (rest) parts.push(`${rest} mo${rest > 1 ? "s" : ""}`);
  return parts.join(" ");
}

// Finds the journey item that talks about this company (e.g. "HCLTech" in the journey title).
function journeyDetail(journey, companyName = "") {
  const key = companyName.split(" ")[0].toLowerCase();
  return journey.find((item) => item.title?.toLowerCase().includes(key))?.detail || "";
}

export default function Summary({ workExperiences, journey = [], education }) {
  const experiences = workExperiences?.length ? workExperiences : fallbackWorkExperiences;

  return (
    <section className="section section-soft" id="experience">
      <div className="section-heading">
        <p className="eyebrow">Experience</p>
        <h2>Where I have worked</h2>
      </div>

      <ol className="timeline">
        {experiences.map((experience) => {
          const duration = durationText(experience.joinedFrom, experience.workedTill);
          const detail = journeyDetail(journey, experience.companyName);
          return (
            <li className="timeline-item" key={`${experience.companyName}-${experience.role}`}>
              <span className="timeline-dot">
                <Briefcase size={16} />
              </span>
              <article className="timeline-card">
                <div className="timeline-head">
                  <div>
                    <h3>{experience.role}</h3>
                    <p className="timeline-company">{experience.companyName}</p>
                  </div>
                  <span className="timeline-dates">
                    {experience.joinedFrom} – {experience.workedTill}
                    {duration && <small>{duration}</small>}
                  </span>
                </div>
                {experience.location && (
                  <p className="timeline-location">
                    <MapPin size={14} /> {experience.location}
                  </p>
                )}
                {detail && <p className="timeline-detail">{detail}</p>}
              </article>
            </li>
          );
        })}
        {education && (
          <li className="timeline-item">
            <span className="timeline-dot education">
              <GraduationCap size={16} />
            </span>
            <article className="timeline-card">
              <div className="timeline-head">
                <div>
                  <h3>{education.degree}</h3>
                  <p className="timeline-company">{education.institute}</p>
                </div>
                <span className="timeline-dates">{education.period}</span>
              </div>
            </article>
          </li>
        )}
      </ol>
    </section>
  );
}
