import '@testing-library/jest-dom';

describe('App', () => {
  it('should import App without errors', () => {
    const App = require('@/App').default;
    expect(App).toBeDefined();
  });
});
