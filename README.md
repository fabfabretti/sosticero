# Sosticero

Sosticero è un’app web per organizzare le supplenze, i permessi brevi e le ore di recupero a scuola. Gestisce gli orari e le attività di due sedi, Centrale e Succursale.

## Funzionalità

### Supplenze

Le assenze si possono inserire manualmente oppure ricevere tramite **Inbox**, collegata a Google Forms. Sosticero incrocia le assenze con l’orario e **calcola automaticamente le lezioni da coprire**, con classe, ora e sede.

In **Amministrazione → Gestione scuola** si possono registrare le chiusure per data, sede e ore. Le ore chiuse non contano nelle assenze o nelle supplenze; le assegnazioni ordinarie interessate vengono liberate. Prima di salvare occorre liberare le assegnazioni che richiedono comunicazione o accettazione. Un permesso sovrapposto resta registrato e viene segnalato con un avviso in Permessi.

![Le assenze e le ore da coprire nel planner delle supplenze](docs/screenshots/supplenze.jpg)

Per ogni ora l’app calcola e ordina le opzioni disponibili: compresenze, ore a disposizione o di potenziamento, recuperi dei permessi e supplenze a pagamento, secondo l’orario e le regole configurate. Si possono assegnare i supplenti, registrare ore scoperte o ingressi e uscite modificati, seguire comunicazioni e risposte ed esportare il foglio giornaliero in PDF.

Le sigle di potenziamento sono configurabili nella [famiglia POT](docs/famiglia-pot.md), mantenendo distinto il codice di ogni attività.

![Le opzioni disponibili per un’ora di supplenza](docs/screenshots/opzioni.jpg)

### Inbox

L’integrazione con Google Forms raccoglie automaticamente le comunicazioni di assenza in una casella da cui possono essere esaminate e accettate.

![La schermata Inbox](docs/screenshots/inbox.jpg)

### Permessi e recuperi

I permessi brevi si registrano e consultano nel registro, con scadenze, ore da recuperare ed esportazione in PDF. Sosticero individua automaticamente le possibili ore di recupero in base all’orario del docente, agli impegni e agli spostamenti tra sedi. Le supplenze assegnate come recupero aggiornano il saldo.

Una supplenza assegnata manualmente come **Anticipo permesso** crea un'ora disponibile per lo stesso docente, utilizzabile in entrambe le sedi. Quando si aggiunge o modifica un permesso con data si può scegliere quante ore applicare, verificando le supplenze mostrate nell'anteprima. Gli anticipi collegati compaiono nel dettaglio recuperi; per modificare una supplenza già utilizzata occorre prima rimuovere il collegamento dal permesso. I recuperi RP di permessi già registrati seguono il consueto flusso, anche se la supplenza precede il giorno del permesso.

![Il registro dei permessi](docs/screenshots/permessi.jpg)

### Orari

Orari di docenti e classi, attività, sedi, compresenze e ricevimenti sono consultabili per data e disponibili in PDF. L’app permette anche di apportare le modifiche previste e gestire le ore con gruppi di alunni.

**L’inserimento completo degli orari nell’app non è ancora completato:** l’orario di base viene importato in JSON; alcune modifiche sono già disponibili nell’interfaccia. I ricevimenti vengono importati separatamente da Excel.

![Gli orari settimanali](docs/screenshots/orari.jpg)

### Banca ore

La banca ore raccoglie le disponibilità settimanali per le supplenze a pagamento e il registro delle ore assegnate, con i relativi totali.

![La banca ore](docs/screenshots/banca-ore.jpg)

### Statistiche

Grafici e riepiloghi mostrano assenze, ore da coprire, esiti delle supplenze e disponibilità. I dati si possono filtrare per periodo e sede, esportare in CSV o stampare.

![La pagina delle statistiche](docs/screenshots/statistiche.jpg)

### Tabellone delle supplenze

Un tabellone per la sala docenti mostra le supplenze della giornata, distinte per sede, docente e ora. È disponibile anche la pubblicazione online delle supplenze.

![Il tabellone delle supplenze](docs/screenshots/tabellone.jpg)

### Backup e archivi

L’app crea backup del database e permette di crearne manualmente, ripristinarli ed esportare o importare un archivio dei dati.

![Backup e archivi](docs/screenshots/backup.jpg)

Le immagini utilizzano nomi e dati fittizi.

## Installazione e sviluppo

La [guida tecnica](docs/development.md) raccoglie le informazioni per installare, aggiornare e sviluppare Sosticero.

## Licenza

Sosticero è **source available, ma non open source**. Copyright © 2026 fabfabretti; tutti i diritti riservati. L’esecuzione di una diversa installazione richiede il permesso scritto del titolare. L’uso autorizzato del servizio ospitato è consentito. Per le condizioni complete vedi [LICENSE.md](LICENSE.md).
