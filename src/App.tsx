import { AuthProvider, OccurrenceProvider } from '@/app/providers';
import { Router } from '@/app/router';

function App() {
  return (
    <AuthProvider>
      <OccurrenceProvider>
        <Router />
      </OccurrenceProvider>
    </AuthProvider>
  );
}

export default App;
