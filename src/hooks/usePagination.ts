import { useState } from 'react';

const PAGE_SIZE = 5;

export function usePagination(total: number) {
  const [requestedPage, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requestedPage, pages);
  if (requestedPage > pages) setPage(pages);

  return {
    page,
    pages,
    setPage,
    isVisible: (index: number) =>
      index >= (page - 1) * PAGE_SIZE && index < page * PAGE_SIZE,
  };
}
