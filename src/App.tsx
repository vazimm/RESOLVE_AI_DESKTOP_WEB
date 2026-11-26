import { QueryProvider } from '@/app/providers';
import { Router } from '@/app/router';

function App() {
  return (
    <QueryProvider>
      <Router />
    </QueryProvider>
  );
}

export default App;
