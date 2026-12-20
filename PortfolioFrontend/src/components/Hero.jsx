import { useEffect, useState } from "react";
import { ArrowDown, Briefcase, Download, Linkedin, Mail, MessageCircle, Phone, Send, Sparkles } from "lucide-react";
import CountUp from "./CountUp.jsx";
import { RESUME_FILE_NAME, RESUME_URL } from "../hooks/useResume.js";
import { findProfileLink, hireMeMailto, whatsappUrl } from "../utils/contactLinks.js";

const buildWords = ["Spring Boot REST APIs", "scalable microservices", "smart automation", "reliable backends"];
const floatingTech = ["Java 21", "Spring Boot", "Microservices", "MongoDB", "AWS S3"];

function shortCompany(name = "") {
  return name.replace(/\s*(Pvt\.?|Private)?\s*(Ltd\.?|Limited)?\s*$/i, "").trim();
}

function useRotatingWord(words, delay = 2400) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = setInterval(() => setIndex((value) => (value + 1) % words.length), delay);
    return () => clearInterval(timer);
  }, [words, delay]);
  return words[index];
}

export default function Hero({ profile, metrics, contact, workExperiences, resumeAvailable }) {
  const word = useRotatingWord(buildWords);
  const primaryEmail = contact.emails[0]?.value;
  const primaryMobile = contact.mobileNumbers[0]?.value;
  const linkedin = findProfileLink(contact.profileLinks, "linkedin");
  const latest = workExperiences?.[0];

  return (
    <section className="hero" id="top">
      <div className="hero-glow" aria-hidden="true" />
      <div className="hero-inner">
        <div className="hero-text">
          <span className="status-pill">
            <span className="status-dot" /> Open to Java Backend &amp; Tech Lead roles
          </span>
          <p className="hero-hello">Hi, I&apos;m</p>
          <h1>{profile.name}</h1>
          <h2 className="hero-role">
            {profile.role} who builds{" "}
            <span className="rotating-word" key={word}>
              {word}
            </span>
          </h2>
          <p className="hero-summary">{profile.summary}</p>

          <div className="hero-actions">
            {primaryEmail && (
              <a className="button primary" href={hireMeMailto(primaryEmail, profile.name)}>
                <Send size={18} /> Hire Me
              </a>
            )}
            {resumeAvailable && (
              <a className="button secondary" href={RESUME_URL} download={RESUME_FILE_NAME}>
                <Download size={18} /> Download Resume
              </a>
            )}
            <a className="button ghost" href="#projects">
              View Projects <ArrowDown size={18} />
            </a>
          </div>

          <div className="quick-contact" aria-label="Quick contact">
            {primaryEmail && (
              <a href={`mailto:${primaryEmail}`} title={primaryEmail} aria-label="Send email">
                <Mail size={18} />
              </a>
            )}
            {primaryMobile && (
              <a href={`tel:${primaryMobile}`} title={primaryMobile} aria-label="Call">
                <Phone size={18} />
              </a>
            )}
            {primaryMobile && (
              <a href={whatsappUrl(primaryMobile)} target="_blank" rel="noreferrer" title="WhatsApp" aria-label="WhatsApp">
                <MessageCircle size={18} />
              </a>
            )}
            {linkedin && (
              <a href={linkedin} target="_blank" rel="noreferrer" title="LinkedIn" aria-label="LinkedIn">
                <Linkedin size={18} />
              </a>
            )}
          </div>
        </div>

        <div className="hero-visual">
          <div className="photo-ring">
            <div className="photo-frame">
              <img
                src="/profilePhoto.jpg"
                alt={`${profile.name}, ${profile.role}`}
                width="399"
                height="540"
                fetchpriority="high"
                decoding="async"
              />
            </div>
          </div>
          {latest && (
            <div className="float-card card-role">
              <Briefcase size={18} />
              <span>
                <small>{/present/i.test(latest.workedTill || "") ? "Current role" : "Last role"}</small>
                <strong>
                  {latest.role} · {shortCompany(latest.companyName)}
                </strong>
              </span>
            </div>
          )}
          <div className="float-card card-exp">
            <Sparkles size={18} />
            <span>
              <small>Experience</small>
              <strong>{profile.experience} in Java</strong>
            </span>
          </div>
          <div className="tech-cloud" aria-hidden="true">
            {floatingTech.map((tech, index) => (
              <span className={`tech-chip chip-${index + 1}`} key={tech}>
                {tech}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="metric-strip">
        {metrics.map((metric) => (
          <article className="metric" key={metric.label}>
            <strong className={/^\d/.test(metric.value) ? "" : "long"}>
              <CountUp value={metric.value} />
            </strong>
            <span>{metric.label}</span>
          </article>
        ))}
      </div>
    </section>
  );
}
