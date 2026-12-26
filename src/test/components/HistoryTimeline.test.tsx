import { render } from '@testing-library/react';
import { HistoryTimeline } from '@/components/HistoryTimeline';
import { mockInitialOccurrences } from '@/test/mocks/occurrences';

afterEach(() => jest.restoreAllMocks());

it('mantém o evento mais recente visível ao abrir e ao receber novos eventos', () => {
  const height = jest
    .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
    .mockReturnValue(500);
  const { history } = mockInitialOccurrences[0];
  const { container, rerender } = render(
    <HistoryTimeline history={history.slice(0, -1)} />
  );
  const list = container.querySelector('ul')!.parentElement!;
  expect(list.scrollTop).toBe(500);

  height.mockReturnValue(620);
  rerender(<HistoryTimeline history={history} />);
  expect(list.scrollTop).toBe(620);
});
