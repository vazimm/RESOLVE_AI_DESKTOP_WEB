import { Loading } from './Loading';

// Exibido enquanto os dados da tela ainda não chegaram da API.
export function QueryStatus({
  error,
  refetch,
}: {
  error: Error | null;
  refetch: () => unknown;
}) {
  if (!error) return <Loading />;
  return (
    <div role="alert" className="query-status">
      <p>{error.message}</p>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => refetch()}
      >
        Tentar novamente
      </button>
    </div>
  );
}
