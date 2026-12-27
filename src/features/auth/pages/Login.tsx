import { useAuth } from '@/app/providers';
import { Loading } from '@/components/Loading';
import { loginSchema } from '@/schemas';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import '@/styles/auth.css';

export function Login() {
  const navigate = useNavigate();
  const { login, isLoading, error: authError } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = loginSchema.safeParse({ email, password });

    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.issues.forEach((err) => {
        const path = err.path[0] as string;
        fieldErrors[path] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    try {
      const authenticatedUser = await login(result.data.email, password);
      navigate(
        authenticatedUser.role === 'admin'
          ? '/admin/dashboard'
          : '/app/occurrences',
        { replace: true }
      );
    } catch {
      // A mensagem é exibida a partir do erro do AuthProvider.
    }
  };

  return (
    <div className="auth-container">
      <aside className="auth-intro">
        <div className="auth-brand">Resolve Aí</div>
        <h2>
          Um lugar para cuidar
          <br />
          do que importa.
        </h2>
        <p>Registre solicitações e acompanhe cada etapa com transparência.</p>
      </aside>
      <div className="auth-box">
        <h1>Bem-vindo de volta</h1>
        <p className="auth-subtitle">Acesse suas solicitações.</p>

        {authError && <div className="error-banner">{authError}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="seu@email.com"
              disabled={isLoading}
            />
            {errors.email && <span className="error-text">{errors.email}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="password">Senha</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="Sua senha"
              disabled={isLoading}
            />
            {errors.password && (
              <span className="error-text">{errors.password}</span>
            )}
          </div>

          <button type="submit" disabled={isLoading} className="btn-primary">
            {isLoading ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
        {isLoading && <Loading />}

        <p className="auth-footer">
          Não tem conta? <Link to="/signup">Cadastre-se</Link>
        </p>
      </div>
    </div>
  );
}
