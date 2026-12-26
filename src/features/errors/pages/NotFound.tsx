import { Link } from 'react-router-dom';
import '@/styles/not-found.css';

export function NotFound() {
  return (
    <main className="not-found">
      <p className="not-found-code">404</p>
      <h1>Página não encontrada</h1>
      <p>O endereço acessado não existe ou foi alterado.</p>
      <Link to="/" className="btn btn-primary">
        Voltar ao início
      </Link>
    </main>
  );
}
