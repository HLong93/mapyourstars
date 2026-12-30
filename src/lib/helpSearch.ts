import { HELP_ARTICLES } from '../data/readingFaqs';

const words = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
const angles = new Set(['mc', 'ic', 'asc', 'dsc']);
const index = HELP_ARTICLES.map(article => ({
  article,
  terms: words([article.id, article.question, article.answer, article.keywords].join(' ')),
}));

// Allow a missing, extra, replaced or transposed letter, but never guess an angle.
function matches(query: string, term: string): boolean {
  if (angles.has(query)) return term === query;
  if (term.includes(query)) return true;
  if (query.length < 4 || Math.abs(query.length - term.length) > 1) return false;
  let i = 0;
  while (i < query.length && query[i] === term[i]) i++;
  if (query.length !== term.length) {
    return query.length > term.length
      ? query.slice(i + 1) === term.slice(i)
      : query.slice(i) === term.slice(i + 1);
  }
  return query.slice(i + 1) === term.slice(i + 1) ||
    (query[i] === term[i + 1] && query[i + 1] === term[i] && query.slice(i + 2) === term.slice(i + 2));
}

export function searchHelp(text: string, category: string) {
  const query = words(text);
  if (text.trim() && !query.length) return [];
  return index.filter(({ article, terms }) =>
    (category === 'All' || category === article.category) &&
    query.every(token => terms.some(term => matches(token, term))),
  ).map(({ article }) => article);
}
