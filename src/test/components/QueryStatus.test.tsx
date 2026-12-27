import { act, render, screen } from '@testing-library/react';
import { QueryStatus } from '@/components/QueryStatus';

afterEach(() => jest.useRealTimers());

it('avisa quando o servidor demora para responder', () => {
  jest.useFakeTimers();
  render(<QueryStatus error={null} refetch={jest.fn()} />);
  expect(screen.getByRole('status')).toHaveTextContent('Carregando...');
  act(() => jest.advanceTimersByTime(5000));
  expect(screen.getByRole('status')).toHaveTextContent(
    'O servidor está iniciando.'
  );
});

it('mostra a falha e permite tentar novamente', () => {
  const refetch = jest.fn();
  render(<QueryStatus error={new Error('Sem conexão')} refetch={refetch} />);
  expect(screen.getByRole('alert')).toHaveTextContent('Sem conexão');
  screen.getByRole('button', { name: 'Tentar novamente' }).click();
  expect(refetch).toHaveBeenCalledTimes(1);
});
