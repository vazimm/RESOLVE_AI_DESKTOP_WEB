export function Pagination({
  page,
  pages,
  setPage,
}: {
  page: number;
  pages: number;
  setPage: (page: number) => void;
}) {
  return (
    <nav className="pagination" aria-label="Paginação">
      <button
        type="button"
        className="btn btn-secondary"
        disabled={page === 1}
        onClick={() => setPage(page - 1)}
      >
        Anterior
      </button>
      <span aria-live="polite">
        Página {page} de {pages}
      </span>
      <button
        type="button"
        className="btn btn-secondary"
        disabled={page === pages}
        onClick={() => setPage(page + 1)}
      >
        Próxima
      </button>
    </nav>
  );
}
