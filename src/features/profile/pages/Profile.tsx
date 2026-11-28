import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/app/providers';
import '@/styles/profile.css';

export default function Profile() {
  const navigate = useNavigate();
  const { user } = useAuth();

  if (!user) {
    navigate('/login');
    return null;
  }

  return (
    <div className="profile-container">
      <header className="profile-header">
        <div>
          <h1>Meu perfil</h1>
          <p>Gerencie seus dados de acesso e informações pessoais.</p>
        </div>
      </header>

      <div className="profile-content">
        <div className="card">
          <h3>Informações Pessoais</h3>
          <div className="profile-info">
            <div className="info-row">
              <label>Nome:</label>
              <span>{user.name}</span>
            </div>
            <div className="info-row">
              <label>Email:</label>
              <span>{user.email}</span>
            </div>
            <div className="info-row">
              <label>Perfil:</label>
              <span className="role-badge">
                {user.role === 'admin' ? 'Administrador' : 'Usuário'}
              </span>
            </div>
            <div className="info-row">
              <label>ID:</label>
              <span>{user.id}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
