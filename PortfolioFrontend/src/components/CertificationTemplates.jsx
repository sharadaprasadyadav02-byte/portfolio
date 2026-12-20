import { Award, Cloud } from "lucide-react";

const showCertificationTemplates = true;

// When you pass an exam: set status to "Certified", add the year and (optional) a verify link.
const certificationTemplates = [
  {
    title: "AWS Certified Solutions Architect - Associate",
    shortName: "AWS SAA-C03",
    icon: Cloud,
    tone: "cloud",
    status: "Preparing",
    detail: "Designing secure, cost-effective and scalable systems on AWS.",
    verifyUrl: "",
  },
];

export default function CertificationTemplates() {
  if (!showCertificationTemplates) {
    return null;
  }

  return (
    <section className="section" id="certifications">
      <div className="section-heading">
        <p className="eyebrow">Certifications</p>
        <h2>Always learning</h2>
        <p className="section-intro">The certification I am working towards right now.</p>
      </div>
      <div className="certification-grid">
        {certificationTemplates.map((certification) => {
          const Icon = certification.icon || Award;
          const earned = certification.status.toLowerCase() === "certified";
          return (
            <article className={`certification-card ${certification.tone}`} key={certification.shortName}>
              <div className="certification-top">
                <span className="icon-badge">
                  <Icon size={22} />
                </span>
                <span className={`cert-status ${earned ? "earned" : ""}`}>{certification.status}</span>
              </div>
              <p className="cert-short">{certification.shortName}</p>
              <h3>{certification.title}</h3>
              <small>{certification.detail}</small>
              {certification.verifyUrl && (
                <a className="text-link" href={certification.verifyUrl} target="_blank" rel="noreferrer">
                  Verify certificate
                </a>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
