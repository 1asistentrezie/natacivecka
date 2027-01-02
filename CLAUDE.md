# Natáčecí den – Marika + Storyboard

Webové aplikace (PWA) pro řízení natáčecího dne na iPadu / Macu. Autor: 1. asistent režie, **komunikuj česky, srozumitelně pro ne-programátora**.

| Aplikace | Adresa | Zdroj |
|---|---|---|
| **Marika** (natáčecí den) | https://1asistentrezie.github.io/natacivecka/ | `index.html` (vše v jednom souboru) |
| **Marika Storyboard (SB)** | https://1asistentrezie.github.io/natacivecka/storyboard/ | generuje se z `index.html` + `storyboard/src/*` |
| **Felix** | repozitář `1asistentrezie/felix` | stejný kód, `ND_CONFIG.project="felix"` (změny se tam přenáší ručně) |

Hosting: GitHub Pages z větve `main` (push = nasazení, ~1 min). Kontrola: `gh run list -R 1asistentrezie/natacivecka -L 1`.

## Struktura

- `index.html` – celá aplikace Marika: `<style id="css">` + IIFE `<script id="main">`. Žádný build.
- `config.js` – Supabase URL + anon klíč + VAPID **veřejný** klíč. **Soukromý VAPID klíč nikdy necommitovat** (je jen v Supabase Secrets).
- `sw.js` – service worker, cache `nd-vN`.
- `slozky-marika.json` – složky obrazů (breakdown) pro Mariku.
- `supabase/`, `supabase-setup.sql` – backend (tabulka `plan`, storage bucket `docs`, funkce pro push).
- `lib/` – knihovny (pdf.js apod.).

### Storyboard (`storyboard/`)
- **Nikdy needituj `storyboard/index.html` ručně** – generuje ho `python3 storyboard/src/build.py` z Marika `index.html`:
  - vloží `storyboard/src/sb-core.js` před řádek `if(standalone)goStandalone(); else if(WEB)webConnect(); else connect(0);`
  - vloží `storyboard/src/sb.css` před `</style>`
  - provede řadu textových náhrad („hooků“) v kódu Mariky – funkce `R(old,new)` v `build.py` hlídá, že se text najde přesně jednou. Když se změní kód Mariky, hook může selhat → uprav `build.py`.
- `storyboard/config.js`: `project:"marikasb"`, `sourceMain:"main"` (plán se tahá z řádku Mariky `main`), `slozkyData:"../slozky-marika.json"`.
- `storyboard/sw.js` – cache `sbk-vN`.
- Verze pro uživatele je text „verze DD. MM. HH:MM“ v hlavičce okna Storyboardy (v `sb-core.js`) – při každém nasazení ji aktualizuj.

## Data (Supabase)

- Tabulka `plan` (sloupce `id`, `json` (jsonb – může přijít jako objekt i string!), `saved_at`, `updated_at`).
  - Marika: řádky `main` (editor) a `public` (čtenáři).
  - SB: `marikasb-main`, `marikasb-public`; denní zálohy storyboardů `marikasb-sbbak-RRRRMMDD`.
  - Moje poznámky: `<projekt>-mynote:<klíč>`.
- Dispozice v PDF (horní lišta → Dispozice, funkce `dp*`): řádky `dispo:RRRR-MM-DD` (`{name,size,b64}` nebo `{deleted:true}`), **společné pro Mariku i SB**, čtou je jen editoři. Sledující (bez přihlášení) čtou veřejnou kopii `docs/dispo/<NS>RRRR-MM-DD_<čas>.pdf`, kterou vystavuje editor (`dpPublish`) – jen včerejšek a dál, staré se mažou (telefony). Offline kopie v IndexedDB `nd-dispo` (sledující `nd-dispo-view`).
- Obrázky storyboardu: storage bucket `docs`, cesta `sb/<NS>/<náhodné>.jpg` (veřejné URL).
- Stav aplikace `S` (dny `S.days[].rows[]`, řádek `type:"shot"|"note"`, časy `from`/`to` "HH:MM").
- SB data v `S.sb`: `scenes[KLÍČ]={shots:[{id,no,type,desc,img,imgOrig,edit,cast,stunts,cars,tech,other,cx,note,min,motif,loc,tod}],def,assign,src,at,nosb}`, `cats`, `custom`, `colors`, `moves{klíč:{day}}` (`"__none"` = nezařazené), `sim[{id,keys,len}]` (točeno současně).
- SB řádky záběrů: `sbShot`, `sbNo`, `sbType`, `sbImg`, `sbX`, `sbCast`, `sbFrom`; klíč pro přesuny/skupiny `sbMvKey(r)` = id záběru nebo `row:<id>` u obrazu bez storyboardu.

### ⚠️ Ochrana dat (po ztrátě storyboardů 17. 12. 2026)
Plán Mariky se do SB smí vložit až po načtení vlastních dat SB (`sbMainOk`). `queueSave` odmítne uložit stav, kde by storyboardy zmizely (`sbKnown`), pokud to nebylo výslovné smazání (`sbAllowDrop`). Neodstraňuj tyto pojistky. Záloha do souboru (Menu) obsahuje i `sb`.

## Časování (Marika)
`retimeFrom(d,i)` – kaskáda od konce předchozího nepevného řádku; `fixedRow(r)` (závazek, martini, konec, bez času); `reflowAfter`, `shiftables`; 2. štáb = řádek `unit2:true` (oranžový pruh, vlastní začátek – časy pod ním se počítají zvlášť). SB obaluje `retimeFrom` kvůli skupinám „točeno současně“.

## Postup úprav
1. Úpravy dělej python skriptem s `str.replace` + kontrolou počtu výskytů (soubory jsou velké, jednořádkové funkce).
2. Kontrola syntaxe: vytáhni `<script id="main">` do `/tmp/m.js` a `node --check`.
3. Po změně Mariky nebo `storyboard/src/*` vždy `python3 storyboard/src/build.py` a zkontroluj i SB.
4. Zvyšuj `APP_BUILD` (Marika) a cache ve `sw.js` / `storyboard/sw.js`, jinak iPad načte starou verzi.
5. Test v Playwright (Chrome) s falešným Supabase; pozor, Safari/iPad se chová jinak (výběr souborů, sdílení, ukládání).
6. Commit + push na `main`, ověř `gh run list`. Uživateli napiš česky, co se změnilo a ať aplikaci zavře a znovu otevře.
