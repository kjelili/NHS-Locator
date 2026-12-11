import { describe, expect, it } from 'vitest';
import { searchEventData } from './analytics';

describe('searchEventData', () => {
  it('sends only known-shaped service names, sorted and de-duplicated', () => {
    expect(searchEventData(['pharmacy', 'dental', 'pharmacy'])).toEqual({ services: 'dental,pharmacy' });
  });
  it('drops anything that could be personal data', () => {
    expect(searchEventData(['NE1 8ST', 'john@example.com', '54.97,-1.61'])).toBeNull();
    expect(searchEventData(['a_and_e', 'my street 12'])).toEqual({ services: 'a_and_e' });
  });
});
