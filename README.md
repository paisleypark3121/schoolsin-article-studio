# Schoolsin Article Studio · v1.0

Editor HTML visuale per articoli scientifici e didattici, progettato per GitHub Pages e per il blocco **HTML personalizzato** di WordPress. Non richiede backend, database, account aggiuntivi, npm install o chiavi API. Tutti gli asset necessari all'editor (inclusi Prism e MathJax) sono inclusi nel repository.

## Pubblicazione su GitHub Pages

1. Accedi a [github.com](https://github.com/) e crea un repository pubblico chiamato `schoolsin-article-studio` (puoi scegliere un altro nome).
2. Estrai lo ZIP. Carica **il contenuto** della cartella `schoolsin-article-studio` nella radice del repository: `index.html` deve essere direttamente nella root, non in una sottocartella. Conserva la struttura di `css`, `js`, `vendor` ed `examples`. Se usi GitHub via browser, puoi trascinare i file e le cartelle in **Add file → Upload files**. In alternativa usa GitHub Desktop o Git.
3. Verifica che il branch sia `main` e conferma il commit. Il file `.nojekyll` è incluso per servire i file statici senza elaborazione Jekyll; se il caricamento web omette i file nascosti, crealo dalla UI di GitHub.
4. Apri **Settings → Pages**. In **Build and deployment**, seleziona **Deploy from a branch**, poi `main` e `/ (root)`. Salva.
5. Attendi il deployment e apri il link indicato in Settings → Pages, normalmente `https://TUO-USERNAME.github.io/schoolsin-article-studio/`.

Non caricare le bozze private nel repository pubblico: carica soltanto il codice dell'applicazione. Le bozze importate non vengono aggiunte al repository.

### Test locale (facoltativo)

Dalla cartella del progetto, con Python 3 installato:

```bash
python -m http.server 8000
```

Apri `http://localhost:8000/`. Su alcuni sistemi il comando è `python3 -m http.server 8000` oppure `py -m http.server 8000`. Non aprire semplicemente `index.html` con doppio clic: i moduli JavaScript possono essere bloccati dal browser su `file://`.

## Utilizzo

All'apertura trovi un articolo dimostrativo sulle funzioni sinusoidali con formule LaTeX e una simulazione canvas con tre slider.

| Modalità | Cosa fa |
| --- | --- |
| Affiancato | Sorgente HTML e visuale modificabile, sincronizzati. Su schermi stretti sono impilati. |
| HTML | Editor del sorgente con evidenziazione della sintassi. |
| Visuale | Modifica diretta dei blocchi testuali, senza eseguire JavaScript importato. |
| Anteprima | Esecuzione del sorgente in un iframe separato; slider, grafici e animazioni possono funzionare. |

- **Importa**: incolla il codice HTML oppure seleziona un file `.html`. Puoi anche incollare direttamente nel pannello HTML.
- **Modifica**: clicca un blocco con contorno tratteggiato. Digita direttamente. Seleziona il testo e usa B, I, U, barrato, rimuovi formattazione o Link. Il menu Tipo blocco consente di cambiare alcuni titoli/paragrafi; `+ ¶` aggiunge un paragrafo dopo il blocco selezionato. Elimina rimuove un blocco supportato dopo conferma.
- **Formule**: doppio clic sulla formula oppure pulsante `∑ Formule`. Modifica il LaTeX, controlla l'anteprima e applica. Per aggiungere una nuova formula, scrivi i delimitatori e il LaTeX nel sorgente HTML e torna alla modalità Visuale.
- **Anteprima**: avvia esplicitamente gli script. `Riavvia` ricrea l'iframe dal sorgente corrente. Desktop/Tablet/Mobile limitano la larghezza dell'iframe (senza emulare completamente un dispositivo).
- **Annulla/Ripristina**: cronologia in memoria fino a 80 stati, con digitazioni ravvicinate raggruppate. Ctrl/⌘ Z e Ctrl/⌘ Shift Z. La cronologia non sopravvive al ricaricamento.
- **Bozza**: il sorgente, il nome e alcune impostazioni vengono salvati in `localStorage`. Una sola bozza per browser/origine; non c'è sincronizzazione tra dispositivi. Esporta regolarmente una copia HTML, perché la cancellazione dei dati del browser o i limiti di spazio possono eliminare o impedire il salvataggio.
- **Copia per WordPress**: copia il sorgente, non il DOM renderizzato. Incollalo in un blocco HTML personalizzato. Se gli appunti non sono disponibili, l'app seleziona il sorgente per la copia manuale. **Esporta .html** scarica il sorgente con il nome della bozza.

## Formule matematiche

Sono riconosciute le formule in nodi di testo con questi delimitatori:

```text
\( ... \)       formula inline
\[ ... \]       formula in display
$$ ... $$       formula in display
[latex] ... [/latex]   shortcode semplice, mostrato come formula inline
$ ... $         facoltativo, attivabile in Impostazioni
```

MathJax 3.2.1 è incluso localmente, con i pacchetti TeX base, ams, newcommand e noundefined. La visualizzazione matematica è SVG; il codice esportato mantiene i delimitatori originali, non l'SVG. Il motore locale in anteprima può essere disattivato se l'articolo ne carica già uno. Il semplice shortcode `[latex]` viene convertito solo nella copia di anteprima locale; non è un'implementazione completa dei plugin WordPress. Formule distribuite tra più tag, MathML già renderizzato, macro/pacchetti avanzati e shortcode con attributi non sono gestiti dall'editor visuale. In HTML usa `&lt;`, `&gt;`, `&amp;` per i caratteri che richiedono escaping.

## Architettura e protezione del sorgente

Il sorgente originale è la fonte di verità. `document-manager.js` analizza i tag e le formule e associa intervalli di caratteri a blocchi editabili. La visuale usa un iframe sandbox senza `allow-scripts`; il parent aggiunge marker temporanei e abilita `contenteditable` solo su blocchi testuali compatibili. Il DOM dell'intero articolo non viene mai serializzato per l'esportazione. Una modifica visuale sostituisce soltanto l'intervallo interno del blocco interessato; la modifica di una formula sostituisce il suo intervallo, oppure il token corrispondente in un blocco già modificato. I marker dell'editor e l'SVG di MathJax non entrano nel sorgente. CSS, script e altre parti esterne agli intervalli modificati restano identici.

La selezione dei blocchi è volutamente conservativa: paragrafi, titoli, celle, elementi di lista, citazioni e div con soli elementi inline, purché esplicitamente chiusi e senza componenti protetti. Per escludere un contenitore (e tutti i discendenti) dall'editor visuale, aggiungi l'attributo `data-studio-protect`:

```html
<div class="my-simulation" data-studio-protect>
  <canvas id="my-plot"></canvas>
  <!-- controlli della simulazione -->
</div>
```

Sono inoltre protetti canvas, SVG, form, input, script, style, codice, MathML, iframe e alcune classi convenzionali come `simulation`, `widget`, `controls`, `chart`, `grafico`. L'app non può inferire tutti i collegamenti semantici tra JavaScript e HTML: se uno script dipende dal testo o da un ID, una modifica intenzionale di quel blocco potrebbe alterarne il funzionamento. Usa l'attributo di protezione per i contenitori dinamici. I blocchi non supportati restano modificabili nel sorgente.

All'interno di un blocco modificato, il browser può normalizzare la formattazione inline, le entità HTML o gli spazi. La garanzia di conservazione riguarda gli intervalli non modificati, non una riproduzione byte per byte di tutto il file dopo un intervento. L'editor sorgente normalizza inoltre le terminazioni di riga secondo il comportamento della textarea. L'analizzatore è un parser conservativo di intervalli, non un'implementazione completa dello standard HTML5: markup malformato o molto particolare può richiedere modifiche manuali.

## Risorse esterne, sicurezza e WordPress

- L'anteprima esegue codice importato in un iframe con `sandbox="allow-scripts"` **senza** `allow-same-origin`; la visuale ha `allow-same-origin` ma non `allow-scripts`. Le due modalità non condividono il DOM.
- Una Content Security Policy nel documento di anteprima limita le risorse. Per impostazione predefinita le richieste remote sono bloccate (eccetto il MathJax locale autorizzato in anteprima). Per CDN, immagini o stili esterni, abilita **Consenti risorse esterne HTTPS** in Impostazioni. L'opzione si azzera alla riapertura. Puoi specificare un URL base HTTPS per risolvere percorsi relativi.
- Esegui soltanto HTML e JavaScript fidati. Il sandbox e la CSP riducono i rischi ma non sono un isolamento di rete assoluto, né impediscono ogni navigazione interna all'iframe, consumo eccessivo di risorse o trasmissione di dati quando abiliti risorse esterne. Non importare segreti, credenziali o script sconosciuti.
- L'anteprima non riproduce il tema, i plugin, i filtri di sicurezza, le API o il backend di WordPress. PHP, shortcode server-side, plugin Gutenberg, script che richiedono accesso al parent, storage/cookie same-origin o alcune librerie CDN potrebbero non funzionare. Il sorgente viene comunque conservato. Verifica sempre l'articolo finale nell'anteprima reale di WordPress; WordPress può rimuovere script o stili in base ai permessi e alla configurazione.
- Il progetto non contiene un backend né telemetria propria. Le bozze rimangono nel browser durante il normale editing, ma il codice importato e le risorse esterne autorizzate possono avere comportamenti propri.

## Struttura

```text
index.html                 interfaccia
css/style.css              layout responsive, tema e syntax highlighting
js/app.js                  controller, editor visuale, anteprima, formule, storage
js/document-manager.js     analisi HTML, patch, sandbox, cronologia
js/math-config.js          configurazione MathJax
js/example.js              esempio incorporato
examples/sinusoidal-functions.html  esempio originale per WordPress
vendor/                    Prism 1.30.0 e MathJax 3.2.1, con licenze
package.json               comandi di test e server locale
tests/                    test automatici (opzionali)
.nojekyll                  pubblicazione statica su GitHub Pages
```

## Test e stato della versione

- `npm test` (Node.js 18+): sette test unitari su analisi, formule, patch, conservazione CSS/JS, wrapping e cronologia. Non richiede installazione di pacchetti.
- `python tests/browser-smoke.py`: test opzionale con Python Playwright e Chromium, caricando i file in memoria (non richiede rete). Installare Playwright e il relativo browser se non presenti; `CHROMIUM_PATH` permette di indicare un eseguibile Chromium già installato.
- I sette test unitari e lo smoke test in Chromium sono stati eseguiti durante la creazione: modifica titolo, formattazione, formule inline e display, conservazione CSS/JS, annulla/ripristina, cambio tipo blocco, aggiunta paragrafo, import di documento completo, script disattivati in visuale, slider funzionante in anteprima e layout mobile.
- L'ambiente di creazione impediva la navigazione HTTP anche su localhost: lo smoke test usa una pagina in memoria, non il deployment reale. Non sono stati verificati end-to-end il caricamento dei file tramite GitHub Pages, la persistenza effettiva di localStorage, la copia/download tramite browser, né il caricamento del bundle MathJax locale dentro l'iframe di anteprima via HTTP. La renderizzazione MathJax in visuale è stata verificata. Queste verifiche, e la compatibilità con gli articoli reali di Schoolsin e Safari/iOS, sono i prossimi test da fare.

## Licenze delle dipendenze

PrismJS 1.30.0 (MIT) e MathJax 3.2.1 (Apache-2.0) sono distribuiti nelle rispettive cartelle `vendor` con i file di licenza originali. Non è necessario caricare librerie da CDN per l'editor.
