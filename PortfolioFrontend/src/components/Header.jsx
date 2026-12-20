import { useEffect, useState } from "react";
import { BookOpen, Flame, Moon, Send, Sun } from "lucide-react";

const themeOptions = [
  { id: "light", label: "Light theme", icon: Sun },
  { id: "dark", label: "Dark theme", icon: Moon },
  { id: "orange", label: "Orange theme", icon: Flame },
];

const navLinks = [
  { href: "#why-me", label: "Why Me" },
  { href: "#skills", label: "Skills" },
  { href: "#projects", label: "Projects" },
  { href: "#experience", label: "Experience" },
  { href: "#contact", label: "Contact" },
];

function initials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export default function Header({ profile, theme, onThemeChange, page = "home" }) {
  const onNotes = page === "notes";
  // On the notes page, section links must go back to the home page first.
  const homeLink = (href) => (onNotes ? `/${href}` : href);

  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`site-header ${scrolled ? "scrolled" : ""}`}>
      <a className="brand" href={onNotes ? "/" : "#top"} aria-label={onNotes ? "Go to portfolio home" : "Go to top"}>
        <span className="brand-mark">{initials(profile.name)}</span>
        <span className="brand-text">
          <strong>{profile.name}</strong>
          <small>{profile.role}</small>
        </span>
      </a>
      <nav className="main-nav" aria-label="Portfolio navigation">
        {navLinks.map((link) => (
          <a href={homeLink(link.href)} key={link.href}>
            {link.label}
          </a>
        ))}
        <a href="/notes" className={onNotes ? "active" : ""} aria-current={onNotes ? "page" : undefined}>
          Notes
        </a>
      </nav>
      <div className="header-actions">
        <div className="theme-switcher" role="group" aria-label="Theme selector">
          {themeOptions.map(({ id, label, icon: Icon }) => (
            <button
              aria-label={label}
              aria-pressed={theme === id}
              className={theme === id ? "active" : ""}
              key={id}
              onClick={() => onThemeChange(id)}
              title={label}
              type="button"
            >
              <Icon size={16} />
            </button>
          ))}
        </div>
        {!onNotes && (
          <a className="button ghost small notes-link" href="/notes" aria-label="Engineering notes">
            <BookOpen size={16} /> <span>Notes</span>
          </a>
        )}
        <a className="button primary small" href={homeLink("#contact")}>
          <Send size={16} /> Hire Me
        </a>
      </div>
    </header>
  );
}
