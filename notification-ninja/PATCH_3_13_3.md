# Notification Ninja 3.13.3: Homepage ohne Server-Wartebildschirm

Stand: 27. November 2026. Veröffentlicht unter **https://notification-ninja.onrender.com/**, Quellstand `e6f4a47e6a2a448d348fb09005db35f06c5cd9b0`. [Öffentliche Abnahme erfolgreich](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/46038801966); die vollständige CI fand anschließend eine Kontowiederherstellungs-Regression bei direkten Menüaufrufen. Die Korrektur und erneute Abnahme stehen in [3.14.0](PATCH_3_14.md).

## Verhalten

Der neue Render-Static-Site-Build legt die Homepage als `index.html` und das Spiel als `play.html` ab. Der Node-Kontodienst bleibt getrennt mit derselben dauerhaften Neon-PostgreSQL-Datenbank bestehen. Homepage und Gastspiel warten weder auf einen Healthcheck noch auf eine Kontowiederherstellung. Die Render-Free-Aufwachseite des Node-Diensts kann vor dessen HTML technisch nicht vom Spiel ersetzt werden; deshalb erhält die statische Website eine eigene Adresse.

Ein gespeichertes Konto wird im Hintergrund wiederhergestellt. Navigation und laufende Gastspiele werden dadurch nicht nachträglich ersetzt. Anmeldung und Registrierung prüfen die API-Bereitschaft mit begrenzten GET-Versuchen; schreibende Anfragen werden niemals automatisch wiederholt. Eingabewerte bleiben bei Verbindungsfehlern erhalten; Zurück und Escape können die Verbindungsphase abbrechen.

Die alte GitHub-Pages-Adresse und bisherige Backend-Lesezeichen bleiben verwendbar. Freiwillige Gastübertragung prüft Quelle, Ziel, Popup, Einmalcode und Ablaufzeit. Sie überträgt keine Kontotoken und löscht den bisherigen Gastspielstand nicht. Lokale Vorschau und Offline-ZIP behalten ihre bisherigen Dateipfade.

## Gestaltung und Suche

Die bisherigen Kontrastkorrekturen für Dark und Noir bleiben enthalten. Verbindungshinweise verwenden die vorhandenen Themenfarben. Das statische Verzeichnis enthält nur freigegebene Laufzeitdateien, den geprüften Download sowie Metadaten. Canonical, zweisprachige Homepage-Titel/-Beschreibungen, Open Graph, robots.txt und Sitemap bereiten die neue Homepage für Suchmaschinen vor. Aufnahme und Platzierung in Suchergebnissen sind damit nicht garantiert und erfolgen nicht sofort.

## Lokale Prüfung

- 639 Repositorytests bestanden, 0 Fehler und 0 übersprungene Tests; tatsächliches lokales PostgreSQL, außerdem SQLite und Transaktions-/Neustartprüfungen.
- 31 gezielte Tests für statischen Build, Pfade, sichere Gastübertragung und asynchronen Kontostart bestanden.
- Echter Chromium-Service-Worker: vollständiger Cache, Homepage-, Index-, Home- und Play-Navigation plus Reload bei abgeschaltetem Netzwerk, 0 JavaScriptfehler.
- 18 native Browserfälle: 320/768/1440 Pixel × Deutsch/Englisch × Netzabbruch/JSON-503/Render-HTML-503. Keine fehlenden Laufzeitdateien oder JavaScriptfehler; Homepage und Gaststart ohne API-Aufruf. Für Bereitschaftsfehler wurden die Warteintervalle im Test beschleunigt, nicht der Produktcode.
- 10 native Kontofensterprüfungen für Verbindungsstatus, erhaltene Felder, Abbruch, Escape, Wiederholen und Abmelden der Listener.
- Tatsächlich gespielte isolierte Runde und anschließende Gastübertragung über getrennte Ursprünge: Einwilligung, Sicherung am Ziel, Quellspielstand und Erhalt nach Reload geprüft.
- Letzte CSS-Nachprüfung: 12 Karriereansichten, 36 Kapitelnummern mit mindestens 9,51:1 Kontrast und 432 Missionstitel/-status; keine Fehler.
- Die öffentliche Dateiprüfung auf dem Diagnose-Quellstand `d86ab03266ff4ec5ed6c71c5a89497175316d8e2` bestätigt alle 74 Dateien per SHA-256, anschließend die neue Origin-Freigabe der API. Der native Browserlauf deckte danach eine fehlende englische Übersetzung der neuen Seitenbeschreibung auf (360 und 1280 Pixel). Der Text wurde übersetzt und die statische Vorabprüfung um vollständige Übersetzungsprüfung erweitert. Die [öffentliche Nachprüfung auf dem korrigierten Quellstand](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/46038801966) ist erfolgreich. 126 öffentliche Browserzustände bei 360/1280 Pixeln bestätigen Deutsch/Englisch, Relaxed/Dark/Noir, Gastnavigation und lesbare Oberflächen ohne JavaScript-, Konsolen- oder CSP-Fehler und ohne erkannte Übersetzungslücken.

## Betrieb und Grenzen

Es wird kein kostenpflichtiger Serverplan eingerichtet. Der statische Build verwendet Render ohne Node-Compute; die vorhandene API bleibt auf Free. Accounts benötigen weiterhin die API und können bei deren Kaltstart warten. Browserbreiten sind Emulationen, keine Abnahme sämtlicher physischer Geräte. Die öffentliche Zwei-Konten-/Neustartprüfung vom 24. November bleibt der historische Persistenznachweis; Backend-Anwendungs- und Datenbankschema werden in dieser Version nicht geändert.

## Bereitstellung

- Homepage: https://notification-ninja.onrender.com/
- Spiel: https://notification-ninja.onrender.com/play.html
- Statische Website: `srv-dc4rbhff3r2c73cfgje0`, Deployment `dep-dc4rg097lnhs739jfme0`, live.
- Bestehende API: `srv-dbnhfprrjlhs738r1ko0`, Deployment `dep-dc4rg0nlk1mc738vv930`, live, weiterhin Free.
- `ALLOWED_ORIGINS` wurde als einzelner Schlüssel erweitert; alle anderen API-Umgebungsvariablen und die Datenbank blieben erhalten.
- Die Einschränkung dieser Cloud-Umgebung erlaubt keinen direkten Abruf der beiden neuen Frontend-/API-Hosts. Die unabhängige öffentliche Abnahme erfolgte deshalb auf GitHub Actions; lokaler Browsernachweis und öffentliche Prüfung werden getrennt ausgewiesen.

## Künftige Builds

`npm run build:ninja:site` erzeugt ausschließlich `dist/notification-ninja-site/`. Dieses Verzeichnis enthält die Homepage an `/`, `play.html`, Laufzeitdateien und den geprüften Offline-Download. `site-build.json` bindet den Build an `RENDER_GIT_COMMIT`. Die API-Adresse wird nicht auf den statischen Host umgeschrieben. Beide Render-Dienste haben automatische Deployments deaktiviert; zukünftige Veröffentlichungen müssen bewusst für den gewünschten geprüften Quellstand gestartet werden. Die alte API-Webadresse kann weiterhin den Render-Wartebildschirm zeigen; der öffentliche Einstieg ist die statische Homepage.
