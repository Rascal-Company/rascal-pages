'use server';

import { createClient } from '@/src/utils/supabase/server';
import { revalidatePath } from 'next/cache';
import type { SiteId } from '@/src/lib/types';
import { checkPagePublish } from '@/src/lib/site-plan-server';
import { publishBlockError, templateIdOf, type PublishErrorResult } from './utils/publish-gate';
import { getActiveOrgMember } from '@/src/lib/active-org';

export async function togglePagePublish(
  siteId: SiteId,
  published: boolean,
  pageSlug: string = 'home'
): Promise<PublishErrorResult | void> {
  const supabase = await createClient();

  // 1. Tarkista käyttäjä
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return {
      error: 'Sinun täytyy olla kirjautunut sisään.',
    };
  }

  // 2. Hae käyttäjän organisaatio
  const orgMember = await getActiveOrgMember(supabase, user.id);

  if (!orgMember) {
    return {
      error: 'Käyttäjätiliä ei löydy.',
    };
  }

  // 3. Varmista että käyttäjä omistaa sivuston
  const { data: site, error: siteError } = await supabase
    .from('sites')
    .select('id')
    .eq('id', siteId)
    .eq('user_id', orgMember.org_id)
    .single();

  if (siteError || !site) {
    return {
      error: 'Sivustoa ei löydy tai sinulla ei ole oikeuksia muokata sitä.',
    };
  }

  // 4. Hae sivuston sivu pyydetyllä slugilla (oletus 'home')
  const { data: page, error: pageError } = await supabase
    .from('pages')
    .select('id, published, content, page_drafts(content)')
    .eq('site_id', siteId)
    .eq('slug', pageSlug)
    .maybeSingle();

  if (pageError) {
    console.error('Virhe sivun haussa:', pageError);
    return {
      error: 'Sivun haku epäonnistui.',
    };
  }

  const drafts = page?.page_drafts as unknown as { content: unknown } | { content: unknown }[] | null;
  const draft = Array.isArray(drafts) ? drafts[0] : drafts;

  // 5. Maksumuuri: tarkistetaan vain kun sivu siirtyy julkaistuksi (RAS-1169)
  if (page && published && !page.published) {
    const check = await checkPagePublish({
      siteId,
      orgId: orgMember.org_id,
      pageSlug,
      templateId: templateIdOf(draft?.content ?? page.content),
    });
    if (!check.ok) return publishBlockError(check.code);
  }

  // 6. Päivitä tai luo sivu julkaisutilalla
  if (page) {
    // Päivitä olemassa oleva sivu
    const { error: updateError } = await supabase
      .from('pages')
      .update({
        published: published,
        // Julkaisu vie myös tallennetun luonnoksen liveksi.
        ...(published && draft ? { content: draft.content } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq('id', page.id);

    if (updateError) {
      console.error('Virhe julkaisutilan päivityksessä:', updateError);
      return {
        error: 'Julkaisutilan päivitys epäonnistui.',
      };
    }
    if (published && draft) {
      await supabase.from('page_drafts').delete().eq('page_id', page.id);
    }
  } else {
    // Jos sivua ei ole ollenkaan, ei voida julkaista
    return {
      error: 'Sivua ei ole vielä luotu. Muokkaa sivua ensin.',
    };
  }

  // 7. Revalidate path
  revalidatePath(`/app/dashboard`);
  revalidatePath(`/app/dashboard/${siteId}`);
}
