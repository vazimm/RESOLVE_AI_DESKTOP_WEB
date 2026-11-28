import { capitalize, isEmpty, formatDate } from '@/utils/string';

describe('String Utilities', () => {
  describe('capitalize', () => {
    it('should capitalize the first letter of a word', () => {
      expect(capitalize('hello')).toBe('Hello');
    });

    it('should handle already capitalized words', () => {
      expect(capitalize('Hello')).toBe('Hello');
    });

    it('should handle empty string', () => {
      expect(capitalize('')).toBe('');
    });

    it('should handle single character', () => {
      expect(capitalize('a')).toBe('A');
    });

    it('should preserve the rest of the string', () => {
      expect(capitalize('heLLo wORLd')).toBe('HeLLo wORLd');
    });
  });

  describe('isEmpty', () => {
    it('should return true for empty string', () => {
      expect(isEmpty('')).toBe(true);
    });

    it('should return true for whitespace-only string', () => {
      expect(isEmpty('   ')).toBe(true);
      expect(isEmpty('\t')).toBe(true);
      expect(isEmpty('\n')).toBe(true);
    });

    it('should return false for non-empty string', () => {
      expect(isEmpty('hello')).toBe(false);
      expect(isEmpty(' a ')).toBe(false);
    });
  });

  describe('formatDate', () => {
    it('should format date correctly', () => {
      const date = new Date(2026, 10, 22); // November 22, 2026
      expect(formatDate(date)).toBe('22/11/2026');
    });

    it('should pad single digit days and months', () => {
      const date = new Date(2026, 0, 5); // January 5, 2026
      expect(formatDate(date)).toBe('05/01/2026');
    });

    it('should handle different years correctly', () => {
      const date = new Date(2000, 11, 25); // December 25, 2000
      expect(formatDate(date)).toBe('25/12/2000');
    });
  });
});
