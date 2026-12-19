import { useQuery } from '@tanstack/react-query';
import { menuApi } from '@/api/endpoints';

const MENU_STALE_TIME = 5 * 60 * 1000;
const PAGE_SIZE = 100; // the API's maximum

/** Active menu packages with their dishes. */
export function usePackages() {
  return useQuery({ queryKey: ['menu', 'packages'], queryFn: () => menuApi.packages(), staleTime: MENU_STALE_TIME });
}

export function useMenuCategories() {
  return useQuery({ queryKey: ['menu', 'categories'], queryFn: menuApi.categories, staleTime: MENU_STALE_TIME });
}

async function fetchAllDishes() {
  const fetchPage = (page) => menuApi.items({ page, limit: PAGE_SIZE, sort: 'name' });
  const first = await fetchPage(1);
  const rest = await Promise.all(Array.from({ length: first.meta.totalPages - 1 }, (_, index) => fetchPage(index + 2)));
  return [first, ...rest].flatMap((response) => response.data);
}

/**
 * Every dish on the menu, loaded once and shared by the menu page and the package form. A menu is small, so searching
 * and filtering happen in the browser (see filterDishes) instead of with a request per change.
 */
export function useAllDishes({ enabled = true } = {}) {
  return useQuery({ queryKey: ['menu', 'items', 'all'], queryFn: fetchAllDishes, staleTime: MENU_STALE_TIME, enabled });
}
