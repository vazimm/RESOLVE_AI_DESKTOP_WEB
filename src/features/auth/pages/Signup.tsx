import { useAuth } from '@/app/providers';
import { signupSchema } from '@/schemas';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import '@/styles/auth.css';

export function Signup() {
  const navigate = useNavigate();
  const { signup, isLoading, error: authError } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setLocalError(null);

    const result = signupSchema.safeParse({
      name,
      email,
      password,
      confirmPassword,
    });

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
      await signup(name, email, password, 'user');
      navigate('/app/occurrences');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Erro ao cadastrar');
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
        <h1>Crie sua conta</h1>
        <p className="auth-subtitle">
          Comece a registrar e acompanhar ocorrências.
        </p>
        <p className="auth-subtitle">
          Cadastro simulado: a senha não é armazenada nem verificada.
        </p>

        {localError && <div className="error-banner">{localError}</div>}
        {authError && <div className="error-banner">{authError}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="name">Nome</label>
            <input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Seu nome completo"
              disabled={isLoading}
            />
            {errors.name && <span className="error-text">{errors.name}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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
              placeholder="Sua senha (mín. 6 caracteres)"
              disabled={isLoading}
            />
            {errors.password && (
              <span className="error-text">{errors.password}</span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword">Confirmar Senha</label>
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirme sua senha"
              disabled={isLoading}
            />
            {errors.confirmPassword && (
              <span className="error-text">{errors.confirmPassword}</span>
            )}
          </div>

          <button type="submit" disabled={isLoading} className="btn-primary">
            {isLoading ? 'Cadastrando...' : 'Cadastrar'}
          </button>
        </form>

        <p className="auth-footer">
          Já tem conta? <Link to="/login">Faça login</Link>
        </p>
      </div>
    </div>
  );
}
