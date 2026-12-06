import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CyberSnake } from '../src/components/CyberSnake';

function buttonsWithoutType(html: string): string[] {
  return (html.match(/<button\b[^>]*>/g) ?? []).filter((tag) => !/type="(?:button|submit|reset)"/.test(tag));
}

describe('CyberSnake', () => {
  it('renders accessible game controls and quiz actions', () => {
    const html = renderToStaticMarkup(<CyberSnake />);
    expect(html).toContain('Cyber Snake game board');
    expect(html).toContain('aria-label="Up"');
    expect(html).toContain('aria-label="Down"');
    expect(html).toContain('aria-label="Left"');
    expect(html).toContain('aria-label="Right"');
    expect(html).toContain('It’s a scam');
    expect(html).toContain('It’s safe');
    expect(html).toContain('aria-live="polite"');
    expect(html).toMatch(/aria-pressed="true"/);
    expect(buttonsWithoutType(html)).toEqual([]);
  });
});
