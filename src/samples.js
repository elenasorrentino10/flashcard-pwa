// Mazzi d'esempio caricati al primo avvio. Scritti da zero per questo progetto.
export const SAMPLES = [
  {
    name: "Capitali d'Europa",
    description: "Paese → capitale. Prova la modalità Scrivi.",
    text: `# Paese|Capitale|nota
Italia|Roma
Francia|Parigi
Germania|Berlino
Spagna|Madrid
Portogallo|Lisbona
Paesi Bassi|Amsterdam|La sede del governo è all'Aia.
Belgio|Bruxelles
Austria|Vienna
Svizzera|Berna|Non Zurigo né Ginevra.
Polonia|Varsavia
Repubblica Ceca|Praga
Ungheria|Budapest
Grecia|Atene
Svezia|Stoccolma
Norvegia|Oslo
Finlandia|Helsinki
Danimarca|Copenaghen
Irlanda|Dublino
Croazia|Zagabria
Slovenia|Lubiana
Romania|Bucarest
Bulgaria|Sofia
Malta|La Valletta|"La" fa parte del nome: anche "Valletta" è accettato.
Slovacchia|Bratislava
Estonia|Tallinn`,
  },
  {
    name: "Inglese: phrasal verbs comuni",
    description: "Italiano → inglese, con una frase d'esempio nella nota.",
    text: `# italiano|inglese|nota
alzarsi (dal letto)|get up|I get up at seven.
arrendersi, smettere|give up|Don't give up now!
cercare (un'informazione)|look up|Look it up in the dictionary.
prendersi cura di|look after|She looks after her little brother.
non vedere l'ora di|look forward to|Dopo "to" il verbo va in -ing: looking forward to seeing you.
scoprire|find out|I found out the truth.
spegnere|turn off / switch off|Turn off the lights, please.
accendere|turn on / switch on|
andare d'accordo con|get on with|I get on well with my cousin.
rimandare|put off|Don't put off your homework.
annullare|call off|They called off the match.
continuare|carry on / go on|Carry on reading.
esaurire, finire (una scorta)|run out of|We've run out of milk.
inventare (una storia)|make up|He made up an excuse.
compilare (un modulo)|fill in|Fill in the form.
rintracciare, raggiungere|catch up with|You go ahead, I'll catch up with you.
crescere|grow up|I grew up in Milan.
indossare, mettersi|put on|Put on your coat.
togliersi (un vestito); decollare|take off|Take off your shoes. / The plane took off.
fermarsi (in auto), accostare|pull over|`,
  },
  {
    name: "Statistica di base",
    description: "Termine → definizione. Meglio in modalità Gira.",
    text: `# termine|definizione|nota
media aritmetica|somma dei valori divisa per il loro numero|Sensibile ai valori estremi.
mediana|valore centrale dei dati ordinati|Con un numero pari di dati: media dei due valori centrali.
moda|valore che compare più spesso|Può essercene più di una.
varianza|media dei quadrati degli scarti dalla media
deviazione standard|radice quadrata della varianza|Si misura nella stessa unità dei dati.
campo di variazione|differenza tra valore massimo e minimo|In inglese: range.
quartile|valore che divide i dati ordinati in quattro parti uguali
outlier|valore molto lontano dagli altri|Spesso: oltre 1,5 volte lo scarto interquartile dai quartili.
correlazione|misura di quanto due variabili variano insieme|Va da -1 a +1. Correlazione non è causalità.
campione|sottoinsieme della popolazione che si osserva
popolazione|insieme completo degli elementi che si vogliono studiare
p-value|probabilità di osservare un risultato almeno così estremo se l'ipotesi nulla è vera|Non è la probabilità che l'ipotesi nulla sia vera.
ipotesi nulla|ipotesi di "nessun effetto" che il test cerca di smentire
intervallo di confidenza|intervallo di valori plausibili per un parametro, con un livello di confidenza dato
distribuzione normale|distribuzione a campana, simmetrica intorno alla media|Circa il 95% dei valori sta entro 2 deviazioni standard.`,
  },
];
