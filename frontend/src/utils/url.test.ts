import { describe, expect, it } from 'vitest';
import { safeExternalUrl } from './url';

describe('safeExternalUrl', () => {
  it('keeps http(s) URLs', () => {
    expect(safeExternalUrl('https://www.nhs.uk/')).toBe('https://www.nhs.uk/');
    expect(safeExternalUrl('http://example.org/a?b=1')).toBe('http://example.org/a?b=1');
  });

  it('adds https to bare domains', () => {
    expect(safeExternalUrl('www.example.co.uk')).toBe('https://www.example.co.uk/');
  });

  it('rejects dangerous or empty values', () => {
    expect(safeExternalUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeExternalUrl(' JavaScript:alert(1)')).toBeUndefined();
    expect(safeExternalUrl('data:text/html,<script>')).toBeUndefined();
    expect(safeExternalUrl('')).toBeUndefined();
    expect(safeExternalUrl(undefined)).toBeUndefined();
  });
});
