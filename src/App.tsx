import { AuthProvider, QueryProvider } from '@/app/providers';
import { Router } from '@/app/router';

function App() {
  return (
    <QueryProvider>
      <AuthProvider>
        <Router />
      </AuthProvider>
    </QueryProvider>
  );
}

export default App;
