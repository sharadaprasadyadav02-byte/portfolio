import { noteTabs } from "./meta.js";
import java from "./java.js";
import data from "./data.js";
import design from "./design.js";
import cloud from "./cloud.js";

const articlesByTab = { java, data, design, cloud };

function wordsIn(block) {
  const text = block
    .slice(1)
    .map((part) => (Array.isArray(part) ? part.flat(2).join(" ") : String(part)))
    .join(" ");
  return text.split(/\s+/).filter(Boolean).length;
}

export const notes = noteTabs.map((tab) => ({
  ...tab,
  articles: (articlesByTab[tab.id] || []).map((article) => {
    const words = article.body.reduce((sum, block) => sum + wordsIn(block), 0);
    return { ...article, tabId: tab.id, minutes: Math.max(3, Math.round(words / 160)) };
  }),
}));

export const allArticles = notes.flatMap((tab) => tab.articles);
