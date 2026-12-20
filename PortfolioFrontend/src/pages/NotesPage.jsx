import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Boxes, Clock, Cloud, Coffee, Database, Search, X } from "lucide-react";
import Header from "../components/Header.jsx";
import NoteBlocks, { slugify } from "../notes/NoteBlocks.jsx";
import { allArticles, notes } from "../notes/index.js";

const TAB_ICONS = { java: Coffee, data: Database, design: Boxes, cloud: Cloud };

// The notes page works even when the backend is down, so it carries its own header details.
const PROFILE = { name: "Sharada Prasad Yadav", role: "Java Backend Developer" };

function readHash() {
  const [tabId, articleId] = window.location.hash.replace(/^#/, "").split("/");
  const tab = notes.find((t) => t.id === tabId) || notes[0];
  const article = tab.articles.find((a) => a.id === articleId) || tab.articles[0];
  return { tabId: tab.id, articleId: article?.id };
}

function matches(article, q) {
  const hay = `${article.title} ${article.summary} ${(article.tags || []).join(" ")}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}

export default function NotesPage({ theme, onThemeChange }) {
  const [{ tabId, articleId }, setPos] = useState(readHash);
  const [query, setQuery] = useState("");
  const [progress, setProgress] = useState(0);
  const articleRef = useRef(null);

  const tab = notes.find((t) => t.id === tabId) || notes[0];
  const article = tab.articles.find((a) => a.id === articleId) || tab.articles[0];
  const index = tab.articles.indexOf(article);
  const prev = tab.articles[index - 1];
  const next = tab.articles[index + 1];
  const results = useMemo(() => (query.trim() ? allArticles.filter((a) => matches(a, query)) : null), [query]);
  const totalMinutes = allArticles.reduce((sum, a) => sum + a.minutes, 0);
  const toc = article ? article.body.filter((b) => b[0] === "h").map((b) => b[1]) : [];

  useEffect(() => {
    document.title = `${article?.title || "Notes"} · Engineering Notes · ${PROFILE.name}`;
  }, [article]);

  // On small screens the tab bar scrolls sideways; keep the active tab visible.
  useEffect(() => {
    document
      .querySelector('.notes-tabs [aria-selected="true"]')
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [tabId]);

  useEffect(() => {
    const onHash = () => setPos(readHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const el = articleRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      setProgress(total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 1);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [article]);

  const open = (nextTabId, nextArticleId, scroll = true) => {
    const target = notes.find((t) => t.id === nextTabId);
    const id = nextArticleId || target.articles[0]?.id;
    window.history.replaceState(null, "", `#${nextTabId}/${id}`);
    setPos({ tabId: nextTabId, articleId: id });
    if (scroll && articleRef.current) {
      const top = articleRef.current.getBoundingClientRect().top + window.scrollY - 90;
      if (window.scrollY > top) window.scrollTo({ top, behavior: "smooth" });
    }
  };

  const listItems = results || tab.articles;

  return (
    <div className="site-shell notes-shell">
      <div className="notes-progress" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
      <Header profile={PROFILE} theme={theme} onThemeChange={onThemeChange} page="notes" />
      <main>
        <section className="notes-hero">
          <div className="notes-hero-inner">
            <a className="notes-back" href="/">
              <ArrowLeft size={16} /> Back to portfolio
            </a>
            <p className="eyebrow">Engineering notes</p>
            <h1>What I learned building real backend systems</h1>
            <p className="section-intro">
              Long-form notes on Java, Kafka, databases, cloud and the systems I designed. Each one explains how the thing
              works inside, the trade-offs, the mistakes I have seen in production, and how I answer it in an interview.
            </p>
            <div className="notes-stats">
              <span>
                <strong>{allArticles.length}</strong> deep-dive articles
              </span>
              <span>
                <strong>{notes.length}</strong> topics
              </span>
              <span>
                <strong>~{Math.round(totalMinutes / 5) * 5}</strong> min of reading
              </span>
            </div>
          </div>
        </section>

        <section className="notes-body">
          <div className="notes-toolbar">
            <div className="notes-tabs" role="tablist" aria-label="Note topics">
              {notes.map((t) => {
                const Icon = TAB_ICONS[t.id] || BookOpen;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={!results && t.id === tab.id}
                    onClick={() => {
                      setQuery("");
                      open(t.id, null, false);
                    }}
                  >
                    <Icon size={16} />
                    <span>{t.label}</span>
                    <em>{t.articles.length}</em>
                  </button>
                );
              })}
            </div>
            <label className="notes-search">
              <Search size={16} />
              <input
                type="search"
                placeholder="Search notes: kafka, gc, index…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button type="button" aria-label="Clear search" onClick={() => setQuery("")}>
                  <X size={14} />
                </button>
              )}
            </label>
          </div>

          <div className="notes-layout">
            <aside className="notes-list" aria-label={results ? "Search results" : `${tab.label} articles`}>
              {results ? (
                <p className="notes-list-head">
                  {results.length} result{results.length === 1 ? "" : "s"}
                </p>
              ) : (
                <p className="notes-list-head">{tab.blurb}</p>
              )}
              {listItems.map((a, i) => (
                <button
                  key={a.id}
                  type="button"
                  className={a.id === article?.id && a.tabId === tab.id ? "active" : ""}
                  onClick={() => open(a.tabId, a.id)}
                >
                  <span className="notes-list-num">{String(i + 1).padStart(2, "0")}</span>
                  <span className="notes-list-text">
                    <strong>{a.title}</strong>
                    <small>
                      {results ? `${notes.find((t) => t.id === a.tabId).short} · ` : ""}
                      {a.minutes} min read
                    </small>
                  </span>
                </button>
              ))}
              {results && results.length === 0 && <p className="notes-empty">No note matches “{query}”.</p>}
            </aside>

            {article && (
              <article className="note-article" ref={articleRef} key={article.id}>
                <div className="note-tags">
                  {(article.tags || []).map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
                <h2 className="note-title">{article.title}</h2>
                <p className="note-meta">
                  <Clock size={14} /> {article.minutes} min read · {tab.label}
                </p>
                <p className="note-lede">{article.summary}</p>

                {toc.length > 2 && (
                  <nav className="note-toc" aria-label="In this article">
                    <p>In this article</p>
                    <ol>
                      {toc.map((h) => (
                        <li key={h}>
                          <a
                            href={`#${tab.id}/${article.id}`}
                            onClick={(e) => {
                              e.preventDefault();
                              document.getElementById(slugify(h))?.scrollIntoView({ behavior: "smooth", block: "start" });
                            }}
                          >
                            {h}
                          </a>
                        </li>
                      ))}
                    </ol>
                  </nav>
                )}

                <div className="note-content">
                  <NoteBlocks body={article.body} />
                </div>

                <div className="note-pager">
                  {prev ? (
                    <button type="button" onClick={() => open(tab.id, prev.id)}>
                      <small>
                        <ArrowLeft size={14} /> Previous
                      </small>
                      <strong>{prev.title}</strong>
                    </button>
                  ) : (
                    <span />
                  )}
                  {next ? (
                    <button type="button" className="is-next" onClick={() => open(tab.id, next.id)}>
                      <small>
                        Next <ArrowRight size={14} />
                      </small>
                      <strong>{next.title}</strong>
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
              </article>
            )}
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <span>
          © {new Date().getFullYear()} {PROFILE.name}
        </span>
        <span>Notes written from hands-on project work</span>
        <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
          Back to top ↑
        </a>
      </footer>
    </div>
  );
}
