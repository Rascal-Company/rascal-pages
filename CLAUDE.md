# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Rascal Pages is a multi-tenant landing page builder SaaS.

For subdomain testing locally, use `test.localhost:3000` which maps to `test.rascalpages.fi`.

## Architecture

Multi-tenant hostname routing lives in `proxy.ts` at the repo root (not `middleware.ts`).

### Organization Model

The system uses an organization-based auth model:
- `auth.users` - Supabase Auth users
- `public.users` - Organizations (single-user companies)
- `org_members` - Links auth users to organizations (`auth_user_id` → `org_id`)
- `sites` - Owned by organizations via `user_id` → `public.users.id`
- `pages` - Belong to sites, store content as JSONB

### Authorization Pattern

All protected endpoints follow this pattern:
1. Get authenticated user from Supabase Auth
2. Look up org membership in `org_members`
3. Verify resource ownership by comparing `user_id` with `org_member.org_id`

## Coding Conventions

- **C-5 (MUST)** Prefer branded `type`s for IDs
  ```ts
  type UserId = Brand<string, 'UserId'>   // ✅ Good
  type UserId = string                    // ❌ Bad
  ```
- **C-6 (MUST)** Use `import type { … }` for type-only imports.
- **C-8 (SHOULD)** Default to `type`; use `interface` only when more readable or interface merging is required.
- **T-1 (MUST)** For a simple function, colocate unit tests in `*.spec.ts` in same directory as source file.

## Git

- **GH-1 (MUST)** Use Conventional Commits format when writing commit messages: https://www.conventionalcommits.org/en/v1.0.0
- **GH-2 (SHOULD NOT)** Refer to Claude or Anthropic in commit messages.

Workflow shortcuts (`qnew`, `qplan`, `qcode`, `qcheck`, `qcheckf`, `qcheckt`, `qux`, `qgit`) are defined as skills in `.claude/skills/`.

## Ulkoasu — jaettu tyylikirjasto `@rascal/theme`

> Kaikki Rascalin frontit (rascal-ai, rascal-crm, rascal-pages, rascal-admin ja rascal-id) käyttävät samaa tyylikirjastoa: repo `Rascal-Company/rascal-design`, paketti `@rascal/theme`. Sovellukset eroavat toisistaan vain korostusväriltään: rascal-crm on sininen, muut ovat oransseja.
>
> **Miksi:** ennen RAS-1623:a jokainen sovellus ja näkymä tehtiin omilla arvoillaan. Pelkästään rascal-ai:ssa oli 156 eri hex-väriä, 32 tekstikokoa ja kaksi rinnakkaista Button-komponenttia. Tyylit eivät saa enää eriytyä sovelluksittain.
>
> Lue `node_modules/@rascal/theme/README.md` ennen käyttöliittymätyötä. Siinä ovat kaikki säännöt, komponentit ja julkaisuohje.

Säännöt koskevat Rascalin omaa käyttöliittymää (dashboard, editori ja asetukset). Asiakkaiden sivustot käyttävät asiakkaan omia värejä, joten niiden koodi on rajattu vahdin ulkopuolelle (ks. `check:design` tiedostossa `package.json`). Älä vie tyylikirjaston rooleja asiakassivustojen renderöintiin.

- **UI-1 (MUST)** Tokenit tulevat paketista (`@import "@rascal/theme/theme.css"`), samoin peruskomponentit ja `cn()` (`@rascal/theme/ui`). `app/components/ui/`:n Button, Input, Label, Textarea, Switch ja DropdownMenu ovat paketin uudelleenvientejä. Card, Dialog, Select ja SegmentedControl jäivät omiksi, koska niiden API tai käytös eroaa paketista. Älä kopioi paketin koodia tähän repoon äläkä tee omaa versiota komponentista, joka paketissa jo on. Sovelluskohtainen komponentti on sallittu, kun paketissa ei ole vastaavaa.
- **UI-2 (MUST)** Väri on aina rooli: `bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `border-border`, `text-{primary|success|warning|destructive|info}-strong` ja `bg-…-subtle`. Ei hex-arvoja eikä Tailwindin sävyjä (`bg-gray-200`, `text-emerald-700`). Korostusvärin päällä teksti on `text-primary-foreground`, ei `text-white`.
- **UI-3 (MUST)** Tekstikoko tulee asteikosta (`text-caption`, `text-body-sm`, `text-body`, `text-title-sm`, `text-title`, `text-headline`, `text-display`), ei `text-[Npx]`-arvoista. Pyöristys on `rounded-field` (kentät ja painikkeet), `rounded-card` (kortit) tai `rounded-full` (sirut ja välilehdet).
- **UI-4 (MUST)** Jos token tai komponentti puuttuu tai sen arvoa pitää muuttaa, muutos tehdään rascal-designiin: PR, uusi tagi ja tarball-tagin nosto jokaisessa sovelluksessa. Ei paikallisia ohituksia tähän repoon.
- **UI-5 (MUST)** Vahti (`npm run check:design` ja testien mukana ajettava ratchet-testi `src/styles/designSystem.ratchet.spec.ts`) laskee rikkomukset (hex, Tailwind-sävyt, `text-[Npx]`, raa'at `<button>`it, inline-tyylit, liukuvärit, lasi) ja vertaa niitä lähtötasoon `design-system-baseline.json`. Luvut saavat vain laskea. Älä nosta lähtötasoa `--update`-valitsimella saadaksesi testin läpi.
- **UI-6 (SHOULD)** Sivu alkaa PageHeaderilla, jonka otsikko on tilannetta kuvaava lause. Näkymässä on enintään yksi korostettu toiminto, ja trendi näytetään aina TrendLabelilla. Ei liukuvärejä, lasipintoja eikä emojeja; ikonit tulevat lucide-reactista.

## Projektinhallinta — Linear (PM-järjestelmä)

> **Linear on ainoa totuuden lähde devauksen seurannassa.** Cyclet, todot, statukset ja projektien läpivienti hoidetaan Linearissa MCP:n kautta.
>
> **n8n-pm-MCP on DEPRECATED projektinhallinnassa — ÄLÄ käytä sitä cyclien, todojen tai seurannan hallintaan.** n8n jää vain workflow-automaatioon (sisältöputket, integraatiot). Kaikki PM → Linear.

### Työtilan rakenne

- **Team:** `Rascal AI` (key `RAS`, id `f7d82c01-f9b3-414f-95ad-5e849f077c43`). Yksi team kattaa kaikki tuotteet.
- **Initiative = tuote.** Tämä repo (rascal-pages) kuuluu initiativeen **Rascal Pages** (id `63777f09-3aa0-40cc-af0b-5147cf53fb65`).
  - Rascal AI — `19bf46c1-b59f-4ebd-98f0-a8fab96f280b`
  - Rascal CRM — `7b0b6459-9602-464d-a07a-551853dfc5f9`
  - Rascal Pages — `63777f09-3aa0-40cc-af0b-5147cf53fb65` ← **tämä repo**
- **Project = ShapeUp-batch** (Ongelma / Appetite / Scope / Valmis kun). Liitetään initiativeen, `targetDate` kuukausi-/kvartaalitarkkuudella.
- **Cycle = 2 viikon devaussykli.** Cycle 1 = 14.6.–28.6.2026, sen jälkeen aina seuraavat 2 vk. Issuet ajastetaan cycleen. Cyclet kulkevat kolmen sarjoissa: **Build A → Build B → Cooldown** (ks. Devausrytmi alla).
- **Issue = todo.** Statuspolku: `Triage → Todo → In Progress → In Review → Done` (lisäksi `Canceled`, `Duplicate`). Huom: tiimillä **ei ole** `Backlog`-tilaa — backlog-tyyppinen tila on nimeltään `Triage`.

### Oletukset uudelle issuelle (todolle)

Kun luot todon devaustyöstä, käytä näitä oletuksia:

- `team`: `RAS`
- `cycle`: nykyinen aktiivinen cycle (hae `list_cycles` `type: current`)
- `state`: `Todo`
- `assignee`: **tekijä joka ajaa Claude Codea juuri nyt — tiimi käyttää tätä, ÄLÄ kovakoodaa Samia.** Käytä `"me"` ellei tekijää ole erikseen kerrottu; voit assignata oikealle tiimin jäsenelle nimellä/emaililla.
- `project`: liitä oikeaan ShapeUp-projektiin jos työ kuuluu sellaiseen.
- `priority`: aseta jos tiedossa (1=Urgent … 4=Low).

Poikkeus: pelkkä ideointi / "joskus myöhemmin" → `state: Triage`, ei cycleä.

Linear MCP -työkalujen CRUD-referenssi ja cyclen läpivientiohje: skill `linear-workflow` (`.claude/skills/linear-workflow/SKILL.md`).

### Devausrytmi — 4 vk devausta + 2 vk cooldown

Devaus kulkee kuuden viikon rytmissä: **Build A (2 vk) → Build B (2 vk) → Cooldown (2 vk)**. Kaikki cyclet ovat 2 viikkoa, koska Linearissa cycle-pituus on tiimitason asetus — cooldown on siksi oma nimetty cycle eikä Linearin natiivi cooldown-aukko. Aukkoon ei voi liittää issueita, jolloin bugityö ja groomaus jäisivät seurannan ulkopuolelle.

| Cycle | Aika | Rooli |
| --- | --- | --- |
| 7 | 7.9.–20.9.2026 | Cooldown |
| 8 | 21.9.–4.10.2026 | Build A |
| 9 | 5.10.–18.10.2026 | Build B |
| 10 | 19.10.–1.11.2026 | Cooldown |

Siitä eteenpäin joka kolmas cycle on cooldown.

- **Build A — aloitetaan.** Uusi työ, riskipitoisin ensin. Scope on lukittu edellisen cooldownin shaping-vaiheessa.
- **Build B — suljetaan.** Ei uusia aloituksia ennen kuin oma Build A:ssa aloitettu työ on `Done`. Jos A:sta valui yli puolet, B:n scope leikataan — leikattu palaa `Triage`en eikä siirry eteenpäin.
- **Cooldown.** Alussa feature freeze: tässä repossa `main` on suoraan live, joten cooldownin ajan mainiin mergetään vain korjauksia. Viikko 1 testauskierros `/testing`-työkalulla, ja löydökset korjataan sitä mukaa kun ne kirjataan. Loppuviikko shaping: `Triage` groomataan ja seuraavan Build A:n lista lukitaan.

### Säännöt

- **L-1 (MUST)** Älä käytä n8n-pm-MCP:tä projektinhallintaan. Linear on ainoa PM.
- **L-2 (MUST)** Jokaisella devaustyöllä on Linear-issue ennen mergeä; viittaa siihen branchissa ja commitissa (`RAS-123`).
- **L-3 (SHOULD)** Päivitä issuen status työn edetessä (In Progress → In Review → Done), älä jätä Todoon.
- **L-4 (SHOULD)** Liitä työ oikeaan initiativeen (tuote) ja, jos sopii, ShapeUp-projektiin sekä aktiiviseen cycleen.
- **L-5 (SHOULD NOT)** Älä kovakoodaa assigneeta yhdelle henkilölle — oletus on tekijä itse (`"me"`).
- **L-6 (MUST)** Build-cyclessä scope on lukittu. Uusi havainto → `Triage`, ei cycleen. Poikkeus: tuotanto rikki (Urgent) → hotfix heti, issue kirjataan jälkikäteen.
- **L-7 (MUST)** Cooldown-cycleen vain bugit, testauslöydökset ja shaping. Ei uusia featureita.
- **L-8 (MUST)** WIP-katto: enintään 2 issueta `In Progress` per henkilö. Uutta ei aloiteta ennen kuin edellinen sulkeutuu.
- **L-9 (MUST)** Build B:ssä ei aloiteta uutta ennen kuin oma Build A:ssa aloitettu työ on `Done`.

## Testaus — pakollinen framework (`/testing`)

> **Jokaiselle devaustyölle luodaan aina testaussuunnitelma** Rascal HQ:n `/testing`-sivulle. Työ ei ole "Done" ennen kuin suunnitelma on olemassa ja dev-kerros läpi. Tämä koskee **ihmistestausta** (testaaja Julia + myyjät) — koodin automaattitestit ovat eri asia.

Toimintaohjeet: skill `testing-plan` (`.claude/skills/testing-plan/SKILL.md`). Pikakomento **`/qtest`** luo suunnitelman ja vie sen AINA prod-Supabaseen (ref `enrploxjigoyqajoqgkj`), ei koskaan dev-/beta-kantoihin.

- **TP-1 (MUST)** Jokaisella devaustyöllä on testaussuunnitelma ennen "Done".
- **TP-2 (MUST)** Dev-kerroksen checklist täydellä ruksilla ennen testaaja-kerrosta.
- **TP-3 (MUST)** Tason 2 hyväksyy vain superadmin.
- **TP-4 (SHOULD)** Asiakkaalle/myyjille näkyvä muutos → 3-portainen + julkaistu jako.
- **TP-5 (SHOULD)** Fail-löydös → Linear-issue linkitettynä caseen.
