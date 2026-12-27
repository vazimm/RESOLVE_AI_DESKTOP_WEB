import { isAxiosError } from 'axios';

export class ApiError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function toApiError(error: unknown): ApiError {
  if (!isAxiosError(error)) return new ApiError('Ocorreu um erro inesperado.');

  const status = error.response?.status;
  if (status === undefined) {
    return new ApiError(
      'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.'
    );
  }
  if (status === 413) return new ApiError('A foto é grande demais.', status);
  if (status >= 500) {
    return new ApiError(
      'O servidor não conseguiu atender ao pedido. Tente novamente.',
      status
    );
  }

  // A API devolve um texto ou, nos erros de validação, uma lista de textos.
  const message: unknown = error.response?.data?.message;
  return new ApiError(
    [message].flat().join(' ') || 'Não foi possível concluir a operação.',
    status
  );
}
