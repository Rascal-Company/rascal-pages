import { describe, expect, it } from 'vitest';
import { PUBLISH_BLOCK_MESSAGES } from '@/src/lib/entitlements';
import { publishBlockError } from './publish-gate';

describe('publishBlockError', () => {
  it('käyttää estokoodin viestiä', () => {
    expect(publishBlockError('PAYMENT_REQUIRED')).toEqual({
      code: 'PAYMENT_REQUIRED',
      error: PUBLISH_BLOCK_MESSAGES.PAYMENT_REQUIRED,
    });
  });

  it('tarkistusvirheelle oma viesti', () => {
    expect(publishBlockError('CHECK_FAILED').error).toMatch(/tarkistus epäonnistui/);
  });
});
