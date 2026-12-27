import { useEffect, useState } from 'react';

const SLOW_AFTER = 5000;

export function Loading() {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER);
    return () => clearTimeout(timer);
  }, []);

  return (
    <p role="status" className="query-status">
      {isSlow
        ? 'O servidor está iniciando. Isso pode levar cerca de 1 minuto.'
        : 'Carregando...'}
    </p>
  );
}
