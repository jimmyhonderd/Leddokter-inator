# Leddokter-inator

Repareer de ledwall. Een puzzelspel van **Leddokter** (Ledjockey) voor telefoon en laptop, met een wall-modus die een echte mapping op je externe scherm bouwt.

**Spelen:** https://jimmyhonderd.github.io/Leddokter-inator/

## Puzzel
- Elk cabinet zit vol LED-modules in de verkeerde kleur. Tik een cabinet om de bovenste module(s) op te pakken en tik een ander cabinet om ze erop te zetten. Dat mag alleen op dezelfde kleur of in een leeg cabinet.
- Elk cabinet één kleur = gerepareerd. Elk gehaald level zet een cabinet bij op je eigen ledwall (32 in totaal).
- `?`-modules zijn dode pixels: de kleur zie je pas als de module bovenop ligt.
- Terug, opnieuw, één extra cabinet per level en een tip (de solver rekent de volgende zet uit).

## Wall-modus (laptop + extern scherm)
1. Open **Wall-modus**, vul cabinets, pixels per cabinet, offset en uitgangsresolutie in.
2. **Mapping PNG** maakt een testbeeld op exacte uitgangsresolutie: elk cabinet genummerd in datavolgorde, met kolom/rij en pixelpositie.
3. **Open wall-venster** zet het venster op je tweede scherm (Chrome/Edge vraagt eenmalig toestemming voor schermbeheer). Klik daarin of druk op `F` voor fullscreen.
4. **Bouwen!** De Leddokter sjouwt cabinet voor cabinet, trekt de datakabels, zet de stroom aan, toont het testpatroon en daarna de content.
5. Gooi poep, tomaten, eieren, bier, bakstenen, vuur of stroom, en zie hem vloekend repareren.

Toetsen in het wall-venster: `F` fullscreen · `B` bouwen · `D` direct klaar · `1–7` gooien · `M` testpatroon · `C` content wisselen · `R` reset · `H` hulp verbergen.

De bediening en het wall-venster praten via BroadcastChannel met elkaar, in dezelfde browser. Er is geen server en geen internet nodig na de eerste keer laden.

## Techniek
Vanilla JS (ES-modules) en Canvas 2D. Alles wordt vector getekend en het geluid live gegenereerd met Web Audio. PWA met service worker en installeerbaar op Android.
