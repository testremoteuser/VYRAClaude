# VYRA — Your body. Your journey.

## Lokaal draaien
    npm install
    npm run dev        # http://localhost:3000
    npm test
    npm run build && npm start

Node 22 of nieuwer.

## Publiceren op Netlify
1. Zet deze map in een Git-repository en kies in Netlify **Add new site → Import an existing project**.
   De instellingen komen uit `netlify.toml`. Of gebruik: `npx netlify-cli deploy --build --prod`.
2. Alleen de map `dist` slepen werkt ook, maar dan zijn online fotoherkenning en receptimport via link er niet.
3. Optioneel: **Site configuration → Environment variables**
   - `GEMINI_API_KEY`: online fotoherkenning en afgeschermde receptsites.
   - `GEMINI_MODEL`: ander model (standaard `gemini-3.8-flash`).
4. Daarna opnieuw publiceren. Open de site op je telefoon en kies **Toevoegen aan startscherm**.

### Let op met de sleutel
- Iedereen die het adres kent, kan de twee API-routes aanroepen. Er zit een eenvoudige limiet per IP op,
  maar stel bij Google ook een budget- of quotumlimiet in.
- Zoeken met Google kan kosten geven; controleer de actuele prijzen.
- Op een gratis Google-niveau kunnen ingestuurde foto's voor productverbetering gebruikt worden. Lees de voorwaarden.

## Optioneel: Google Health (alleen Node-server, voorbereiding)
Zet `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` en `GOOGLE_REDIRECT_URI` (`.../api/google/callback`).
Dit test alleen de aanmelding; er worden nog geen gegevens opgehaald.

## Beperkingen
- Stappen tellen werkt alleen met VYRA open en het scherm aan.
- Browsermeldingen komen alleen zolang de app draait; gebruik de agendaherinneringen (.ics).
- De lokale voedingstabel en micronutriënten zijn indicatieve waarden, geen officiële NEVO-export.
- Offline schatten haalt de eerste keer een model op en herkent vooral internationale gerechten.
- VYRA geeft geen medisch advies.
