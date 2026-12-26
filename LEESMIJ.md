# Call of Schiet

Shooter in de browser voor maximaal 8 spelers, met Team Deathmatch en Infected.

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
De host kiest in de lobby de spelmodus, de speeltijd, het aantal kills om te winnen en de bots.
- **Team Deathmatch**: het eerste team met genoeg kills wint.
- **Infected**: iedereen begint als overlever en na 8 seconden wordt iemand besmet. Besmetten hebben een mes
  en zijn sneller. Wie wordt uitgeschakeld, wordt ook besmet. Haalt een overlever de eindtijd, dan winnen de overlevers.

## Besturing
WASD lopen, muis kijken en schieten, rechtermuis richten, Shift rennen, spatie springen, C bukken,
R herladen, 1/2 wapen wisselen, G granaat of flashbang, Tab scorebord, Esc menu.

## Je class
Kies in het menu een hoofdwapen, een pistool, een granaat of flashbang en een skin.
Helm, schouders en rugzak houden altijd de teamkleur, zodat je ziet wie bij wie hoort.

Op een telefoon of tablet verschijnen er knoppen op het scherm. Houd je telefoon liggend: links lopen,
rechts vegen om te kijken. Een `Menu`-knop rechtsboven opent de instellingen.

## Met een controller
Koppel je PS4- of PS5-controller via bluetooth met je telefoon of computer en druk in het spel op een knop.
Linkerstick lopen, L3 rennen, rechterstick kijken, R2 schieten, L2 richten, kruis springen, rondje bukken,
vierkant herladen, driehoek wapen wisselen, R1 of L1 granaat, pijl omhoog scorebord, Options menu.
In de menu's kies je met de pijltjes en kruis. Met L1 en R1 blader je door de wapensoorten.

## Zelf aanpassen
- `wapens.json`: alle wapens, werpwapens en skins (schade, tempo, magazijn, kleuren). Een makkelijke plek om te beginnen.
- `spel.py`: de spelregels. Bovenaan staan getallen zoals `LEVEN` en `RESPAWN`.
- `wereld.py`: de map, een lijst met blokken.
- `bots.py`: hoe slim de bots zijn.
- `server.py`: verbindingen en lobby's.
- `static/`: wat je in de browser ziet (JavaScript).

Herstart het spel na een aanpassing.

Gebruikt: three.js (MIT) en de lettertypes Barlow en Big Shoulders Stencil (OFL). De licenties staan in `static/`.
