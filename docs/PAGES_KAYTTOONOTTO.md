# Rascal Pages myyntiin: käyttöönotto

Kaksi vaihetta. Vaihe 1 riittää käsin myymiseen. Vaihe 2 avaa itsepalvelun (19 €/kk per sivusto).

## Vaihe 1: myynti käsin

Haara `fix/pages-myyntikuntoon` (RAS-232, RAS-233, RAS-235, RAS-1800, RAS-1801, RAS-1802).

1. Lisää Verceliin (production) `SLACK_ALERT_WEBHOOK_URL`, sama arvo kuin Rascal AI:ssa.
2. Mergeä ja deployaa. Migraatioita ei ole.
3. Käy läpi testaussuunnitelma alla yhden oikean asiakkaan kanssa.

### Testaussuunnitelma (luonnos, 3 porrasta)

Dev-kerros: tsc, eslint, yksikkötestit, tuotantobuild, läpiklikkaus puhelimen leveydellä.

| Case | Askeleet | Odotettu tulos |
| --- | --- | --- |
| Oma domain | Lisää asiakkaan domain asetuksissa, tee DNS-muutos, avaa domain | Sivusto aukeaa https:llä |
| Domainin poisto | Paina "Poista verkkotunnus", lataa asetukset uudelleen | Domain on poissa |
| Liidi perille | Lähetä lomake julkaistulta sivulta | Liidi näkyy CRM:ssä ja lahjaviesti tulee, jos se on käytössä |
| Oma webhook | Aseta lomakkeelle https-webhook, julkaise, lähetä lomake | Webhook saa liidin |
| Evästeet, hylkäys | Lisää GA4-tunnus, avaa sivu yksityisessä ikkunassa, paina Hylkää | Googlen skriptiä ei ladata |
| Evästeet, hyväksyntä | Paina Hyväksy, sitten alareunan Evästeasetukset | Skripti latautuu, peruutus tuo palkin takaisin |
| Tietosuojaseloste | Lisää osoite kohdassa Asetukset → Analytiikka | Linkki näkyy lomakkeen alla ja palkissa |
| Väärä tunniste | Tallenna Meta Pixel -kenttään tekstiä | Tallennus estyy ja virhe kertoo oikean muodon |

## Vaihe 2: itsepalvelu

Haara `feature/pages-vaihe2` (PR #56 + main + vaihe 1 + korjaukset). Järjestys on tärkeä.

### Päätökset ennen aloitusta

- Kenen Stripe-tilille maksut tulevat (Rascal vai Mak8r).
- Pages-kiintiöt nykyisille kolmelle organisaatiolle. Oletus on 1 sivusto ja 25 sivua.

### Stripe (ensin testitila, sitten live)

1. Tuote "Rascal Pages Basic", hinnat 19 €/kk ja 190 €/v, verot hinnan päälle.
2. Stripe Tax käyttöön (Suomi). Checkout käyttää `automatic_tax`-asetusta ja epäonnistuu ilman sitä.
3. Kuponki −40 %, kesto `repeating` 12 kk. Toimii sekä kuukausi- että vuositilauksessa.
4. Customer Portal käyttöön: kortin vaihto, laskut ja peruutus.
5. Webhook osoitteeseen `https://app.rascalpages.fi/api/stripe/webhook`, tapahtumat:
   `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`,
   `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`.
6. Ympäristömuuttujat Verceliin: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
   `STRIPE_PRICE_BASIC_MONTHLY`, `STRIPE_PRICE_BASIC_YEARLY`, `STRIPE_FOUNDING_COUPON_ID`.

### Tuotantoon vienti

1. Aja migraatio `20261102_site_plans.sql` **ennen** deployta. Ilman taulua julkaisu ja sivuston poisto estyvät.
2. Tarkista, että jokaisella julkaistulla sivustolla on paketti:

   ```sql
   select s.subdomain, sp.tier, sp.billing_status
   from sites s left join site_plans sp on sp.site_id = s.id
   where exists (select 1 from pages p where p.site_id = s.id and p.published);
   ```

3. Aseta kiintiöt, jos oletus ei riitä (`organization_products.settings`: `included_sites`, `max_pages`).
4. Deployaa ja aja kohdan 2 kysely uudelleen. Migraation ja deployn välissä julkaistu sivusto on ilman
   pakettia, ja kävijät näkisivät "Tulossa pian" -sivun.
5. Testaa maksu: osto → julkaisu → peruutus → sivusto piiloon → uusi tilaus.
6. Testaa poisto: maksullisen sivuston poisto päättää tilauksen Stripessä.
7. Aseta `PAGES_SELF_SERVE=true` viimeisenä. Siihen asti dashboardiin pääsevät vain organisaatiot, joilla on Pages-tuote.

### Testaussuunnitelma, maksullinen julkaisu (luonnos, 3 porrasta)

Maksu testataan Stripen testitilillä ympäristössä, jolla on oma kanta. Vercelin esikatselu käyttää samoja Supabase-muuttujia kuin tuotanto, joten siellä testaaminen kirjoittaisi tuotantoon.

Dev-kerros, tehty paikallisesti 16.12.2026: osto testikortilla, alv 25,5 %, webhook, portaali, peruutus, toinen tilaus samalle sivustolle ja roolit.

| Case | Askeleet | Odotettu tulos |
| --- | --- | --- |
| Osto ja julkaisu | Omistaja julkaisee luonnoksen, valitsee 19 €/kk ja maksaa testikortilla | Paluu sivustolle, sivuston voi julkaista ja se näkyy kävijälle |
| Vuositilaus | Sama, valitse 190 €/v | Laskulla 190 € + alv |
| Jäsen ostaa | Kirjaudu jäsenenä ja yritä ostaa | Viesti: vain omistaja tai ylläpitäjä |
| Maksu hylätään | Maksa kortilla 4000 0000 0000 0002 | Maksu ei mene läpi, sivusto pysyy luonnoksena |
| Uusinta epäonnistuu | Käytä testikelloa ja korttia 4000 0000 0000 0341 | Sivusto näkyy 7 päivää, sitten piiloutuu |
| Peruutus | Peru tilaus portaalissa | Sivusto näkyy maksetun jakson loppuun |
| Uusi tilaus | Osta uudelleen tilauksen päätyttyä | Sivusto tulee takaisin näkyviin |
| Sivuston poisto | Poista maksullinen sivusto | Tilaus päättyy Stripessä |
| Nykyinen sivusto | Avaa ja muokkaa ennen maksumuuria julkaistua sivustoa | Toimii kuten ennen, maksua ei pyydetä |
| Rascal-paketti | Julkaise uusi sivusto, kun kiintiö on täynnä | Maksuikkuna aukeaa |

### Laskutuksen suojat

- Sivustolle, jolla on voimassa oleva tilaus, ei avata toista maksua. Maksuhäiriössä avautuu laskutusportaali.
- Vanhan tilauksen peruutus ei piilota sivustoa, jolla on uudempi tilaus, Rascal-paikka tai pysyvä ilmaisuus.
- Jos kaksi maksua ehtii silti läpi, Slackiin tulee hälytys. Ylimääräinen tilaus hyvitetään käsin.
- Sivustoa ei poisteta, jos sen tilausta ei saada päätettyä.
