# Call of Schiet

Shooter in de browser voor maximaal 8 spelers, met Team Deathmatch, Gun Game, Infected en Prophunt op acht maps,
en Zombies op twee eigen maps.

## Spelen
1. Pak de zip uit.
2. Dubbelklik op `start_online.bat`. De eerste keer installeert hij wat hij nodig heeft.
3. Het spel opent in je browser. Maak een lobby, kopieer de link en stuur hem naar je vrienden.

Je vrienden hoeven niets te installeren. Laat het zwarte venster open: sluit je het, dan stopt het spel.
De link is elke keer anders als je opnieuw start. Alleen oefenen met bots kan met `start.bat`.

Werkt dubbelklikken niet? Typ dan in een terminal in deze map:

    pip install -r requirements.txt
    python server.py --online

## Spelmodi
De host kiest in de lobby de spelmodus, de map, de speeltijd en het aantal kills om te winnen.
Met + en - onder elk team kiest de host hoeveel bots daar meedoen, van 0 tot 4. Een echte speler gaat altijd voor.
- **Team Deathmatch**: het eerste team met genoeg kills wint. Met kills achter elkaar, zonder dood te gaan, verdien je:
  3 kills een UAV (20 seconden iedereen op de minimap), 4 kills een drone die je bestuurt en laat ontploffen,
  5 kills een granaatwerper met 6 granaten. Daarna begint het tellen opnieuw, dus je kunt alles vaker verdienen in één leven.
  Je gebruikt een streak wanneer je wilt. Ga je dood, dan tel je weer vanaf nul, maar houd je wat je al verdiend had.
- **Gun Game**: iedereen tegen iedereen. Je begint met de Wesp en krijgt na elke kill het volgende van de 26 wapens.
  Als laatste krijg je een mes: wie daarmee een kill maakt, wint. Is de tijd om, dan wint wie het verst is.
- **Infected**: iedereen begint als overlever en na 8 seconden wordt iemand besmet. Besmetten hebben een mes
  en zijn sneller. Wie wordt uitgeschakeld, wordt ook besmet. Haalt een overlever de eindtijd, dan winnen de overlevers.
- **Prophunt**: één team verandert in voorwerpen (props) en krijgt 45 seconden om zich te verstoppen. De hunters zoeken
  met een shotgun en een pistool. Alle props gevonden? Dan winnen de hunters de ronde, anders de props. Daarna wisselen de
  teams van rol. Een prop mag 3 keer veranderen, heeft 2 flashbangs, kan zich vastzetten en kan fluiten om te lokken.
- **Zombies**: samen of alleen zo veel mogelijk rondes overleven. Zie hieronder.

### Zombies
Je begint met 500 goud en een pistool. Elke ronde komen er meer zombies en ze worden sterker en sneller.
- **Moeilijkheid** gaat net als in Call of Duty. Ronde 1: 150 levens, en alles slentert. Elke ronde komen er 100 levens bij, en vanaf
  ronde 10 steeds 10%. Vanaf ronde 6 gaan er zombies sprinten, vanaf ronde 10 allemaal. Rennend blijf je ze voor.
  Na twee klappen ga je neer, met Stierenbloed na vier. Een hoofdschot doet 3 tot 5 keer zoveel schade (shotgun nauwelijks meer).
- **Goud** krijg je door zombies te raken en te doden. Een hoofdschot en het mes leveren het meest op.
- **Ramen**: zombies trekken de planken los. Houd F vast om ze terug te zetten; dat levert ook goud op.
- **Deuren** koop je open, zodat je bij de rest van de map komt. Iedereen heeft daar wat aan.
- **Wapens** koop je aan de muur, of je neemt een gok bij de **mystery box** (950 goud, willekeurig wapen).
  De box verhuist soms naar een andere plek. Op de minimap is hij het blauwe vierkantje.
- **Perks** koop je bij een automaat: Stierenbloed (dubbele levens), Vlugge vingers (twee keer zo snel herladen),
  Tweede adem (alleen: jezelf overeind helpen, hooguit 3 keer; samen: anderen twee keer zo snel helpen)
  en Dubbelschot (elke kogel telt als twee).
- **Neer**: zonder levens ga je op de grond liggen en ben je je perks kwijt. Een ander kan je overeind helpen door F vast te
  houden. Komt er niemand, dan doe je de volgende ronde weer mee. Ligt iedereen, dan is het potje voorbij.
- **Bonussen** die zombies soms laten vallen: volle kogels, één klap (alles gaat in één keer dood), dubbel goud en grote knal.

Bots doen niet mee. Zombies trekken zich niets aan van rook, wel van een flashbang.

## Maps
Voor Zombies zijn er het Ziekenhuis (9 zalen) en het Kerkhof (7 gebieden), allebei groot en in het donker.
De andere modi spelen op Haven, Bouwplaats, Boerderij, Supermarkt en Dorp (drie keer zo groot). Drie maps hebben twee verdiepingen met trappen:
Flatgebouw, Vliegveld (groot) en Kasteel (groot). Je minimap laat de verdieping zien waar je bent. Een kleine, lichte stip
is iemand op de andere verdieping. Elke map heeft 10 eigen props.

## Besturing
WASD lopen, muis kijken en schieten, rechtermuis richten, Shift rennen, spatie springen, C bukken,
R herladen, 1/2 wapen wisselen, muiswiel of E tijdens het richten met een sniper: 1x of 2x zoom, G werpwapen, Tab scorebord, Esc menu.

3 UAV, 4 drone en 5 granaatwerper gebruiken, als je ze verdiend hebt (of pijl links kiezen, pijl rechts gebruiken). Zijn al je kogels op, dan krijg je een mes.

In Zombies: F kopen, planken terugzetten en helpen (vasthouden).

Als prop: muiswiel of 1 t/m 0 prop kiezen, E veranderen, Q of rechtermuis vastzetten, F fluiten, G flashbang.

## Je class
Kies in het menu een hoofdwapen, een pistool, een werpwapen (granaat, flashbang, claymore of rookgranaat), een perk en een skin.

### Rookgranaat
Maakt na anderhalve seconde een dikke rookwolk, die 12 seconden blijft hangen. Niemand kan erdoorheen kijken, bots ook niet.
Kogels gaan er wel doorheen. Je krijgt er één per leven. Hoe groot de wolk is en hoe lang hij blijft, staat bij `rook` in `wapens.json`.

### Claymore
Een mijn die je voor je voeten neerzet. Na 1 seconde werkt hij: loopt een vijand aan de voorkant langs, dan klikt en knalt hij.
De twee lichtstralen laten zien waar hij afgaat. Aan de achterkant is het veilig.
Je krijgt er één per leven en hij blijft liggen als je doodgaat. Er liggen er hooguit 2 van jou tegelijk.
Vijanden kunnen hem kapotschieten; dan knalt hij meteen. Bots zetten er geen neer en letten er niet op.

### Opzetstukken
Elk wapen heeft één vizier en daarnaast maximaal 2 opzetstukken. Het spel onthoudt je keuze per wapen.
- **Vizier**: geen (geen zoom), 0,5x (halve zoom), 1x (de gewone zoom) of 1,5x. Snipers houden hun eigen kijker met 1x en 2x.
- **Demper**: je schot klinkt zachter, vijanden zien je kogels niet vliegen en je komt niet op hun minimap als je schiet.
  Met een UAV zien ze je wel. De Fret en de Uil hebben al een demper.
- **Groter magazijn**: de helft meer kogels per magazijn. Past niet op de Dubbelloop.
- **Grip**: 40% minder terugslag.
- **Stock**: je loopt bijna net zo snel als normaal terwijl je richt.

Opzetstukken werken niet in Gun Game: daar heeft iedereen dezelfde wapens. Bots hebben er geen.

### Perks
Je hebt één perk tegelijk, en wisselen telt vanaf je volgende leven:
- **Snelle handen**: je herlaadt 40% sneller.
- **Extra granaat**: je krijgt er één werpwapen bij.
- **Bomvest**: je krijgt de helft minder schade van granaten, claymores, de drone en de granaatwerper.
- **Zonnebril**: een flashbang doet je niks.

Perks werken in Team Deathmatch en Infected, niet in Gun Game en Prophunt. Bots hebben geen perk.

Helm, schouders en rugzak houden altijd de teamkleur, zodat je ziet wie bij wie hoort.

Op een telefoon of tablet verschijnen er knoppen op het scherm. Houd je telefoon liggend: links lopen,
rechts vegen om te kijken. Een `Menu`-knop rechtsboven opent de instellingen.

## Met een controller
Koppel je PS4- of PS5-controller via bluetooth met je telefoon of computer en druk in het spel op een knop.
Linkerstick lopen, L3 rennen, rechterstick kijken, R2 schieten, L2 richten, kruis springen, rondje bukken,
vierkant herladen, driehoek wapen wisselen, R1 of L1 werpwapen, pijl omhoog scorebord, Options menu.
In de menu's kies je met de pijltjes en kruis. Met L1 en R1 blader je door de wapensoorten.
L3 tijdens het richten met een sniper: 1x of 2x zoom. Pijl links kiest een score streak, pijl rechts gebruikt hem.
In Zombies: vierkant tikken is herladen, vierkant vasthouden is kopen, planken terugzetten en helpen.
Als prop: pijl links en rechts prop kiezen, driehoek veranderen, L2 vastzetten, R2 fluiten, R1 flashbang.

## Zelf aanpassen
- `wapens.json`: alle wapens, werpwapens en skins (schade, tempo, magazijn, kleuren), de opzetstukken (`vizieren` en `opzetstukken`), de perks en de kill streaks. Onder `zombies` staan de prijzen en perks van Zombies. Met `gungame_groepen` kies je de volgorde in Gun Game. Een makkelijke plek om te beginnen.
- `spel.py`: de spelregels. Bovenaan staan getallen zoals `LEVEN`, `VERSTOPTIJD` en `PROP_WISSELS`.
- `zombies.py`: de regels van Zombies. Bovenaan staan getallen zoals `KLAP`, `NEER_TIJD` en `BONUS_KANS`.
- `zombiekaarten.py`: de twee maps van Zombies.
- `kaarten.py`: de andere maps, elk een lijst met blokken en props.
- `props.json`: naam en maat van alle props. Hoe ze eruitzien staat in `static/props.js`.
- `wereld.py`: rekenwerk voor botsingen, kogels en routes.
- `bots.py`: hoe slim de bots zijn.
- `server.py`: verbindingen en lobby's.
- `static/`: wat je in de browser ziet (JavaScript). De zombies staan in `static/zombies.js`.

Herstart het spel na een aanpassing.

Gebruikt: three.js (MIT) en de lettertypes Barlow en Big Shoulders Stencil (OFL). De licenties staan in `static/`.
