import { useMemo } from "react";
import ContactBand from "../components/ContactBand.jsx";
import CertificationTemplates from "../components/CertificationTemplates.jsx";
import Header from "../components/Header.jsx";
import Hero from "../components/Hero.jsx";
import Loader from "../components/Loader.jsx";
import NotesTeaser from "../components/NotesTeaser.jsx";
import ProjectExplorer from "../components/ProjectExplorer.jsx";
import ScrollReveal from "../components/ScrollReveal.jsx";
import Skills from "../components/Skills.jsx";
import Strengths from "../components/Strengths.jsx";
import Summary from "../components/Summary.jsx";
import SystemMap from "../components/SystemMap.jsx";
import usePortfolio from "../hooks/usePortfolio";
import useResume from "../hooks/useResume.js";
import { normalizeContact } from "../utils/contactLinks.js";

export default function PortfolioPage({ theme, onThemeChange }) {
  const { portfolio, loading, error } = usePortfolio();
  const resumeAvailable = useResume();
  const contact = useMemo(() => normalizeContact(portfolio?.contact), [portfolio]);

  if (loading) {
    return <Loader message="Loading portfolio" />;
  }

  if (error) {
    return <Loader message={error} tone="error" />;
  }

  const { profile } = portfolio;

  return (
    <div className="site-shell">
      <Header profile={profile} theme={theme} onThemeChange={onThemeChange} />
      <main>
        <Hero
          profile={profile}
          metrics={portfolio.metrics || []}
          contact={contact}
          workExperiences={portfolio.workExperiences}
          resumeAvailable={resumeAvailable}
        />
        <ScrollReveal direction="up">
          <Strengths highlights={profile.highlights} />
        </ScrollReveal>
        <ScrollReveal direction="up">
          <Skills groups={portfolio.skillGroups} />
        </ScrollReveal>
        <ScrollReveal direction="up">
          <SystemMap />
        </ScrollReveal>
        <ScrollReveal direction="up">
          <ProjectExplorer projects={portfolio.projects} />
        </ScrollReveal>
        <ScrollReveal direction="up">
          <NotesTeaser />
        </ScrollReveal>
        <ScrollReveal direction="up">
          <Summary workExperiences={portfolio.workExperiences} journey={portfolio.journey} education={profile.education} />
        </ScrollReveal>
        <ScrollReveal direction="up">
          <CertificationTemplates />
        </ScrollReveal>
        <ScrollReveal direction="up">
          <ContactBand profile={profile} contact={contact} resumeAvailable={resumeAvailable} />
        </ScrollReveal>
      </main>
      <footer className="site-footer">
        <span>
          © {new Date().getFullYear()} {profile.name}
        </span>
        <span>Built with React, Spring Boot &amp; MongoDB</span>
        <a href="#top">Back to top ↑</a>
      </footer>
    </div>
  );
}
