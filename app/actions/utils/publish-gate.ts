import { PUBLISH_BLOCK_MESSAGES, type PublishBlock } from '@/src/lib/entitlements';

export type PublishErrorCode = PublishBlock | 'CHECK_FAILED';

export type PublishErrorResult = { error?: string; code?: PublishErrorCode };

export function publishBlockError(code: PublishErrorCode): PublishErrorResult {
  return {
    code,
    error:
      code === 'CHECK_FAILED'
        ? 'Julkaisuoikeuden tarkistus epäonnistui. Yritä hetken päästä uudelleen.'
        : PUBLISH_BLOCK_MESSAGES[code],
  };
}
