import { lazy, Suspense, useEffect, useState } from "react";
import Loader from "./components/Loader.jsx";
import PortfolioPage from "./pages/PortfolioPage.jsx";

// The notes page is loaded only when someone opens /notes.
const NotesPage = lazy(() => import("./pages/NotesPage.jsx"));
const isNotesPath = () => /^\/notes\/?$/.test(window.location.pathname);

const themes = ["light", "dark", "orange"];

export default function App() {
  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem("portfolio-theme");
    return themes.includes(savedTheme) ? savedTheme : "light";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("portfolio-theme", theme);
  }, [theme]);

  if (isNotesPath()) {
    return (
      <Suspense fallback={<Loader message="Loading notes" />}>
        <NotesPage theme={theme} onThemeChange={setTheme} />
      </Suspense>
    );
  }

  return <PortfolioPage theme={theme} onThemeChange={setTheme} />;
}
