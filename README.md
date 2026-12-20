# 🎅 Weihnachtsmann-Detektor 3000

Eine Web-App, mit der man den Weihnachtsmann am Himmel „findet“: Handy in den Himmel halten, auf **Suchen** drücken, und nach ein paar Sekunden fliegt der Weihnachtsmann in 3D mit Schlitten und Rentieren durch das Kamerabild.

## So funktioniert's
1. Seite auf dem Handy öffnen und **„Detektor einschalten“** tippen. Kamera und Bewegungssensor erlauben.
2. Handy in den Himmel halten und **„Weihnachtsmann suchen“** tippen.
3. Ein Radar piept einige Sekunden lang. Danach taucht in der Ferne ein Licht auf, und der Weihnachtsmann kommt näher.
4. Er fliegt eine große Schleife um dich herum und wirft dabei ein paar Geschenke ab. Dabei bleibt er an seiner Stelle am Himmel, auch wenn das Handy geschwenkt wird. In Kurven legt er sich in die Schräglage, und die Rentiere folgen der Flugbahn. Ist er nicht im Bild, zeigt ein Pfeil die Richtung.
5. Zum Schluss fliegt er direkt auf dich zu, zieht kurz vor dir hoch, dreht ab und verschwindet als funkelnder Stern im Himmel.

## Als App installieren
- **iPhone (Safari):** Teilen-Symbol → „Zum Home-Bildschirm“
- **Android (Chrome):** Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“

Danach startet die App im Vollbild mit eigenem Icon und funktioniert auch offline.

## Geheime Einstellungen
**Dreimal schnell oben links auf „🎅 WM-DETEKTOR 3000“ tippen.** Dort lassen sich Suchdauer, Größe, Flugdauer, Kamera-Winkel, Geräusche und die „Ho Ho Ho“-Stimme einstellen.

## Wichtig: HTTPS
Kamera und Bewegungssensor funktionieren nur über **https://**, zum Beispiel über GitHub Pages.

## Entwicklung
Quellcode liegt in `src/` (three.js). `app.js` wird gebaut mit:
```
npm install
npm run build
```

## Versionsnummer
Die Versionsnummer steht in `package.json` (`"version"`). `npm run build` übernimmt sie automatisch in die App (Startbildschirm unten, geheime Einstellungen) und in den Offline-Speicher (`sw.js`).
