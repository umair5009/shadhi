const byName = (a, b) => a.name.localeCompare(b.name);

const includesText = (text, needle) => Boolean(text) && text.toLowerCase().includes(needle);

/**
 * Filters and sorts dishes in memory, using the same parameters as the menu page's URL.
 * @param {object[]} dishes
 * @param {{ q?: string, category?: string, isAvailable?: 'true'|'false', sort?: string }} params
 */
export function filterDishes(dishes, { q, category, isAvailable, sort }) {
  const needle = q?.trim().toLowerCase();
  const matches = dishes.filter(
    (dish) =>
      (!category || dish.category?._id === category) &&
      (!isAvailable || String(dish.isAvailable) === isAvailable) &&
      (!needle || includesText(dish.name, needle) || includesText(dish.description, needle) || dish.ingredients?.some((entry) => includesText(entry, needle))),
  );
  const direction = sort?.startsWith('-') ? -1 : 1;
  const compare = sort?.replace('-', '') === 'price' ? (a, b) => a.price - b.price || byName(a, b) : byName;
  return matches.sort((a, b) => direction * compare(a, b));
}

/** One page of an in-memory list, with the same `meta` shape the API returns. */
export function paginateLocally(rows, page, limit) {
  const totalPages = Math.max(1, Math.ceil(rows.length / limit));
  const current = Math.min(Math.max(1, page || 1), totalPages);
  return { rows: rows.slice((current - 1) * limit, current * limit), meta: { page: current, limit, total: rows.length, totalPages } };
}

/** Dishes matching a name or category, ordered by category and then name. */
export function searchByCategory(dishes, text) {
  const needle = text.trim().toLowerCase();
  return dishes
    .filter((dish) => !needle || includesText(dish.name, needle) || includesText(dish.category?.name, needle))
    .sort((a, b) => (a.category?.name ?? '').localeCompare(b.category?.name ?? '') || byName(a, b));
}
