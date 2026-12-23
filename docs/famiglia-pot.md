# Famiglia POT

In **Amministrazione → Configurazione → Tipi di ora**, l'amministratore può selezionare le sigle che appartengono alla famiglia POT. POT è sempre il tipo base; nessun'altra sigla viene aggiunta automaticamente. La disponibilità per supplenze, la visibilità tra i candidati e la presenza presso la scuola rimangono impostazioni indipendenti.

Per una sigla non ancora importata, usare **Nuova sigla → Crea sigla**, poi cercarla in **Famiglia POT → Aggiungi una sigla**. Le nuove sigle iniziano non disponibili e non visibili tra i candidati: configurare le relative regole nella tabella.

Una sigla selezionata conserva la propria identità ed è mostrata, per esempio, come **POT/ALF**. In Orari si può disabilitare o riattivare la singola ora. In Supplenze un'attività della famiglia nella stessa classe è proposta come compresenza; il tipo di copertura registrato rimane quello dell'attività. Se alla stessa ora è presente anche un'altra attività, il candidato mostra un avviso e richiede conferma.

In **Statistiche → A disposizione**, il totale comprende tutte le ore della famiglia, anche quelle disabilitate o associate a una classe. Le ore abilitate rispettano lo stato dell'ora e le regole dei tipi presenti. Il grafico delle coperture e la relativa tabella distinguono POT e ciascuna sigla, usando gli stessi nomi anche nelle esportazioni.

La configurazione corrente determina le etichette anche per le assegnazioni già registrate. Aggiungere o rimuovere una sigla non modifica l'assegnazione; eventuali conflitti indipendenti, come un docente assente, restano segnalati.

Per le supplenze a lungo termine, le ore della famiglia POT sono escluse dall'orario ereditato se non è stata indicata una scelta per quella singola ora. Le scelte esplicite restano valide e possono essere riviste nell'anteprima della supplenza.

## Backup precedenti alla conversione

Durante l'aggiornamento dell'installazione esistente, le categorie storiche CP e CA vengono convertite una volta in POT e ALF, anche nelle copie di statistiche e nelle evidenze di correzione. Prima della conversione si conservano copie private non modificate dei backup gestiti. Le istantanee complete di recupero restano abbinate alle rispettive versioni dell'applicazione e non vengono modificate.

Copie di backup e archivi JSON scaricati o conservati altrove non sono convertiti automaticamente. Prima di importarli in questa versione occorre farli convertire separatamente; non sovrascrivere dati correnti senza una procedura di ripristino approvata.
