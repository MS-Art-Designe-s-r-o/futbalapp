import { describe, expect, it } from 'vitest';
import { buildRegistrationMessageEmail } from './registration-message-email';

describe('buildRegistrationMessageEmail', () => {
  it('obsahuje text, meno hráča a kontakt', () => {
    const html = buildRegistrationMessageEmail({ childName: 'Mathias Kočan', body: 'Dobrý deň,\n\nprosíme o doplnenie.' });
    expect(html).toContain('prosíme o doplnenie.');
    expect(html).toContain('Mathias Kočan');
    expect(html).toContain('info@fkknv.sk');
  });
  it('escapuje HTML', () => {
    const html = buildRegistrationMessageEmail({ body: '<script>x</script>' });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
});
