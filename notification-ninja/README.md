# Notification Ninja

**3.19.0 lokal gebaut und geprüft; Veröffentlichung noch offen.** Eine eigene pentatonische Dojo-Komposition verbindet Menü, Lernen, Gaming, Schlafen und Bosse mit acht lokal synthetisierten Instrumentenmodellen und passenden Spielgeräuschen. 766 Repositorytests, 28 native Audioprüfungen des gebauten Spiels und 14 akustische Lebenszyklusprüfungen sind bestanden. Menschliche Hörabnahme und physische Geräte sind offen. [Änderungen 3.19](PATCH_3_19.md) · [Prüfstatus 3.19](QA_3_19.json).

**Veröffentlicht und live geprüft: 3.18.0**. Zwölf eigene Requisiten und mehrphasige Signaturaktionen, unabhängige kosmetische Phasen im Trupp und ein privat eingerichtetes Admin-Testkonto. [Änderungen](PATCH_3_18.md) · [Prüfstatus](QA_3_18.json) · [Historischer 3.17-Nachweis](QA_3_17.json).

756 Repositorytests mit tatsächlichem PostgreSQL 17 und SQLite ohne Fehler oder übersprungene Tests, 540 Truppfälle, 1.008 Bodenfälle, 64 Homepage-Fälle mit 428 Sprachwechseln, 446 Menüwechselprüfungen und sechs echte lokale Gast-Dojo-Runden sind bestanden. Alle 15 [CI-Jobs](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/48147658801), [Build und Asset-Veröffentlichung](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/48147658800) und die [öffentliche Read-only-Abnahme](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/48147658901) sind bestanden. **https://notification-ninja.onrender.com/** liefert die geprüfte Laufzeitrevision `9d2ca450458f7ccc5e8e3142be0d19848b49afd4`; 88 öffentliche Dateien stimmen per SHA-256 mit dem Build überein, 126 Gastzustände sind öffentlich geprüft.

Das Produktiv-Testkonto ist serverintern mit Passwort, Rolle, Wallet und Inventar verifiziert; die Testsitzung ist widerrufen und der API-Prozess nach Entfernung der drei Bootstrap-Variablen mit derselben Revision erneut live. Die getrennten HTTP-/Browser-UI-Prüfungen liefen mit synthetischen lokalen Konten in zwei Kontexten, einschließlich Ausrüsten aller zwölf Skins und sechs Supers sowie Serverneustart und Abmelden. Ein Produktiv-HTTP-/Browser-Admin-UI-Test wird damit nicht behauptet.

Physische Geräte-/Bildratenmessungen, Jugendtests und neue menschliche Sprachaufnahmen bleiben ausständig.

Die Anmeldung wartet innerhalb des Spiels auf die Bereitschaft des getrennten Kontodiensts. Unangemeldete Besucher können Homepage und Gastspiel ohne API-Anfrage öffnen. Bestehende Konten, Datenbank und Gastspielstände werden erhalten. Ein Gastprofil kann nach ausdrücklicher Zustimmung vom alten Webauftritt übernommen werden; Zugangsdaten werden dabei nicht übertragen.

Die [3.13.2-Abnahme](PATCH_3_13_2.md), die [3.13.1-Abnahme](EXPANSION_3_13.md), der [native Karrieredurchlauf vom 17. November](FULL_GAME_AUDIT.md) und die [öffentliche Zwei-Konten-/Neustartprüfung vom 24. November](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/45445114118) bleiben getrennte historische Nachweise. Die in 3.18 erfolgte Produktivkonto-Einrichtung und der anschließende saubere API-Neustart sind separat in [QA_3_18.json](QA_3_18.json) dokumentiert; sie ersetzen keinen neuen öffentlichen Zwei-Konten-/Neustartlauf oder Tests auf physischen Geräten.

Ein eigenständiges Browser-Wischspiel auf **Deutsch und Englisch** für Jugendliche ab etwa 13 Jahren. Ablenkungen schneiden, hilfreiche Inhalte durchlassen: Das aktuelle Ziel entscheidet. Lernen, Gaming und Schlafen haben eigene illustrierte Dojos und unterschiedliche Regeln. Die finale Wortmarke hat keinen zusätzlichen Slogan.

[Homepage](home.html) · [Anforderungen PDF](REQUIREMENTS.md) · [Vollständige Anforderungsmatrix](REQUIREMENTS_FULL.md) · [Prüfbericht](TEST_REPORT.md) · [English](README.en.md)

## Lokal starten, einschließlich Accounts und Datenbank

Voraussetzungen: Node.js **24**, npm; Python 3 nur zum Erstellen des Download-ZIPs.

```bash
npm ci
npm run build:ninja
npm run serve:ninja
```

Im Browser **http://127.0.0.1:8083/** öffnen. Dieser eine Prozess liefert Frontend und API aus und erstellt automatisch `server/data/ninja.sqlite`. Es ist kein separater Datenbankprozess und kein externer Zugangsschlüssel nötig. Server beenden und erneut starten erhält Konten, Sitzungen, Wallet, Besitz, Missionen und veröffentlichte Ergebnisse, solange derselbe Datenordner besteht.

Alternativ die statische Seite starten: `npm run serve`, dann `http://127.0.0.1:8000/notification-ninja/home.html`. Dieser Prozess liefert selbst keine Konto-API; die Website-Konfiguration kann den öffentlichen Backend-Dienst ansprechen. Der Browserdownload enthält das vollständige Gastspiel mit ausdrücklich deaktivierter Kontenanbindung. Ein reines GitHub-Pages-Hosting kann das Backend nicht ausführen.

## Spielen und Fortschritt

- **Gast:** Keine Registrierung und keine Namenspflicht. Drei kostenlose kurze Alltagsrunden; lokales Profil und Offlinebetrieb. Vorhandene Namen, Münzen, Fähigkeiten, Erfolge und Looks bleiben erhalten.
- **Konto:** Freiwillig mit Ninja-Name, privater E-Mail, Passwortbestätigung und Datenschutz-Zustimmung. Die E-Mail wird nicht öffentlich angezeigt und aktuell nicht per E-Mail bestätigt. Den einmal angezeigten Wiederherstellungscode sicher aufbewahren; ohne Passwort und Code kann das Konto nicht wiederhergestellt werden. Synchronisierter Kontofortschritt ist vom ursprünglichen Gastprofil getrennt.
- **NIM:** Erklärt das Wischen, Durchlassen, Fehler, Pause und neue Freischaltungen. Trainingshinweise zeigen die passende Aktion; normale Runden verraten sie nicht. Die Hilfe bietet außerdem ein **ungewertetes Tastentraining** ohne Wischpräzision und Zeitdruck.
- **Kampagne:** 18 Hauptmissionen, sechs je Welt, mit verschiedenen Zielen, kurzen Einführungen, Voraussetzungen, Bestleistungen und ausdrücklichen Belohnungen. Kapitel öffnen neue Welten. Acht frühere Herausforderungen und drei Autoplay-Bosse bleiben als Zusatz erhalten. Bereits gekaufte Räume bleiben nutzbar.
- **Open Run:** Ein Modus, drei Herzen, zwei werfende Ninjas, kein Countdown. Sanfter Einstieg, kontinuierlich steigendes Tempo. Gekaufte Fähigkeiten und Supers sind deaktiviert; Skins sind kosmetisch. Frühes Beenden bleibt ungewertet.
- **Sammlung:** 36 Erfolge, 18 Fähigkeiten einschließlich sechs Supers in drei aufeinander aufbauenden Ästen und zwölf Looks mit fünf kosmetischen Seltenheitsstufen. Fähigkeiten werden unter **Basar → Fähigkeiten** freigeschaltet. Fünf Ninja-Ränge und drei wechselnde Tages-/Wochenaufgaben bleiben erhalten. Kaufen, Abholen und Ausrüsten sind eigene Aktionen; der erste gekaufte Super wird als Standard gewählt, weitere Supers werden bewusst gewechselt. „Ansehen“ entfernt die einzelne ungelesene Nachricht, lässt ihre Münzbelohnung aber abholbar.
- **Ergebnis:** Echte Punkte, richtige Entscheidungen und Fehler sowie eine kurze freiwillige Reflexion. Reflexionsantworten werden nicht an die API übertragen. Neustart und Pause machen sind beide erreichbar.

Normale Runden: ein Ninja auf Entspannt, zwei auf Normal, drei auf Profi. Der ausgerüstete Ninja wirft sichtbar aus seiner Hand. Falscher Schnitt und durchgelassene Ablenkung kosten je ein Herz, sofern kein vorher aktivierter Schild den Fehler abfängt. Bewertung erfolgt pro Objekt einmal.

Maus: gedrückt über ein Objekt ziehen. Touch: Fingerwischbewegung im Spielfeld. Leertaste aktiviert die freigeschaltete Super; Pause, Fortsetzen und Beenden sind sichtbar. Vollbild wird nur nach geeigneter Nutzeraktion angefragt. Bei Browserablehnung bleibt die große Spielansicht erhalten; echtes iPhone-Vollbild hängt von Safari ab.

## Balance-Tabelle

Maßgeblich sind die gemeinsamen Kataloge `progression.js`, `adventure.js` und `journey.js`; die Zahlen unten dokumentieren die gewählten Vorgaben. Kein Echtgeld, keine Lootboxen.

| Quelle / Kauf | Münzen | Art / Grenze |
|---|---:|---|
| Gute Entscheidungen in normalen Standardrunden | 1 je 14; mit Münzgespür je 12 | Wiederholbarer Grundverdienst vor Schwierigkeits-/Bonusfaktoren |
| Kurze Alltagsrunde | 1 je richtiger Entscheidung | Eigener begrenzter Beutel mit höchstens 24 Münzen vor Abschlussboni |
| Münzobjekt / volle 25er-Schnittcombo | jeweils 1; Münzobjekt mit Doppelter Fund 2 | Grundmünzen vor Faktoren, innerhalb derselben Abschnittsgrenze |
| Abschnittsbeutel | 8 / 10 / 12 | Grenze Entspannt / Normal / Profi; Goldener Lauf erhöht sie um 25 %, abgerundet |
| Qualifizierter Abschluss | 2; bewusster Stopp zusätzlich 1 | Ab mindestens 12 richtigen Entscheidungen; kein Bonus für Herzverlust/sofortigen Abbruch |
| Hauptmission | 3 / 4 / 6 | Einmalige ausdrücklich abzuholende Erstabschlussbelohnung je Mission; Wiederholung behält begrenzte Rundenmünzen |
| Erfolg | 3–20 | 36 verschiedene einmalige Belohnungen, ausdrücklich abholen |
| Tages-/Wochenaufgaben | 2/3/4 täglich; 4/5/6 wöchentlich | Je Periodenaufgabe einmal; kein Anwesenheitsbonus |
| Fähigkeit pro Aststufe | 35 / 90 / 180 / 240 / 360 / 480 | Sechs Stufen je Ast, jeweils Vorgänger nötig, einmaliger Besitz |
| Kaufbare Skins | 80 / 180 / 320 | Kosmetik; Rang-/Wochenlooks werden erspielt |
| Wochenpodium | 100 / 60 / 30 | Drei unterschiedliche reguläre Konten, geprüfte und veröffentlichte Open Runs; nach UTC-Wochenende einmal abholen |
| Früher Raumzugang | 80 / 180 / 320 | Gaming / Schlafen / Master; Gaming und Schlafen alternativ durch Kapitelabschluss kostenlos |
| Historische Kulissenkäufe | 160 / 220 / 280 | Besitz und bestehende Auswahl bleiben erhalten; kein Archiv-Reiter im Basar |

Runmünzen werden erst am Ende einmalig gesichert; bei Accounts erst nach erfolgreicher Serverprüfung. Erstabschluss- und Erfolgsbelohnungen werden getrennt abgeholt. Servertransaktionen und Idempotenz verhindern doppelte Auszahlung, auch bei parallelen Tabs.

## Einstellungen und Gestaltung

Creme, Mint, Koralle, Gold und Lavendel, dunkle Konturen und drei eigens illustrierte Räume orientieren sich an den Mock-ups. Das Logo liegt als [PNG](branding/Notification-Ninja-Logo.png) und [PDF](branding/Notification-Ninja-Logo.pdf) vor. Menüs, Regeln, NIM, Canvasbeschriftungen und Ergebnis sind umschaltbar DE/EN; Benutzernamen werden nicht übersetzt.

Musik und Effekte sind separat regelbar, zusätzlich gibt es Stummschaltung, ruhige Effekte und eine unabhängige Einstellung für Bildschirmwackeln. Gewählte Standardwerte: Musik 40 %, Effekte 50 %, Ton aktiv, Wackeln aktiv; die Betriebssystemeinstellung für reduzierte Bewegung wird berücksichtigt. Ton startet erst nach der Browserfreigabe durch eine Nutzeraktion.

Das Intro ist eine eigene Canvas-/SVG-Animation aus Ninja-Perspektive mit vier Szenen und insgesamt 20 Sekunden regulärer Laufzeit, keine MP4-Datei. Es lässt sich überspringen, pausieren und erneut ansehen; bei reduzierter Bewegung werden die Szenen mit „Weiter“ aufgerufen. Acht lokal ausgelieferte MP3-Clips erzählen die kurzen NIM-Sätze auf Deutsch und Englisch; die Stimme wird nicht mehr vom Browser ausgewählt. Die Clips sind synthetisch vertont, keine menschliche Sprecheraufnahme. Das anschließende Training bleibt getrennt.

**Deine Zeit im Dojo** zeigt weiterhin aktive Runden auf diesem Gerät, getrennt nach Gast-/Kontoprofil. Daneben gilt dein beim Einstieg bewusst gewähltes Zeitfenster für das sichtbare Spiel einschließlich Menüs und Intro. Verborgene Tabs zählen nicht. Bei Ablauf ist nur neue Zeit oder die Rückkehr zur Homepage möglich. Die alten optionalen Pausenerinnerungs-Regler sind entfernt. Die lokale Statistik bleibt erhalten und verändert keine Belohnungen.

## Daten, Migration und Sicherheit

Gastspielstände bleiben unter `notification-ninja:save:v1` im localStorage. Neue Kapitel werden versioniert ergänzt; alte Missions-IDs, gekaufte Inhalte und bereits abgeholte Belohnungen bleiben erhalten. Geräteeinstellungen besitzen einen eigenen normalisierten Schlüssel. Beschädigte Daten fallen auf validierte Vorgaben zurück; blockierter Speicher wird nicht als erfolgreiche dauerhafte Speicherung ausgegeben.

Die Hauptadresse ist **https://notification-ninja.onrender.com/** als eigenständige statische Website; der bestehende Kontodienst wird separat angebunden. Das veröffentlichte Spiel benötigt keinen `REBOOT-Digital-Balance`-Pfad. GitHub Pages, die bisherige Konto-Webadresse und die neue statische Adresse haben getrennte Browserspeicher. „Gastspielstand mitnehmen“ startet deshalb eine ausdrückliche Übernahme im neuen Fenster mit erneuter Bestätigung; das Original bleibt erhalten. Nur das validierte Gastprofil wird übertragen, keine Kontositzung, laufende Runde oder gerätebezogene Spielzeit. Kontofortschritt bleibt serverseitig und ist nach erneutem Anmelden verfügbar. [Aktueller Ablauf und technische Grenzen](PATCH_3_13_3.md).

Konten verwenden PostgreSQL über `DATABASE_URL` oder lokal weiterhin eine separate SQLite-Datei. Beide Adapter bieten Transaktionen, Fremdschlüssel, Constraints und Migrationen. Passwort-Hashes: scrypt mit zufälligem Salt, N=32768, r=8, p=1. Sitzungstokens und Wiederherstellungscodes haben 256 Bit Zufall; auf dem Server liegen nur ihre Hashes. Neue v3-Accounttokens werden im Browser nur in **sessionStorage** gehalten, niemals Passwörter gespeichert. Die historische v2-Gerätekennung kann unter `notification-ninja:leaderboard:v1` im localStorage erhalten bleiben, damit frühere eigene Demo-Einträge noch gelöscht werden können; sie ist kein v3-Kontotoken. Abmelden widerruft die Sitzung und kehrt zur Homepage zurück; bestätigte Kontolöschung verlangt das Passwort und entfernt verknüpfte Daten. Der Gastspielstand wird dabei nicht zum letzten Konto umgeschrieben.

Server-Wallet und Ledger sind maßgeblich. Käufe, Belohnungen und Gutschriften erfolgen transaktional mit Idempotenzschlüsseln. Ein Gastkonto darf sichere Einführungseinstellungen übernehmen, aber keine beliebigen lokalen Münzen, XP oder Freischaltungen zu verifiziertem Kontoguthaben machen. Das ursprüngliche Gastprofil bleibt getrennt erhalten. Neue Account-Tages- und Wochenaufgaben verwenden geräteübergreifend UTC (Tag um 00:00, Woche am Montag); Gäste behalten ihren lokalen Kalender. Netzwerkfehler werden mit Status und Wiederholen-Möglichkeit angezeigt; unbestätigte Kontorunden ergeben kein sofort ausgebbares Guthaben.

Gespeichert werden Pseudonym, Passwort-/Wiederherstellungshash, Sitzungshash, Fortschritt, Walletaktionen und servergestartete Laufmetadaten samt Startsnapshot, Protokollhash und geprüftem Ergebnis. Das Eingabeprotokoll wird zur Prüfung übertragen und im Tab zwischengespeichert, auf dem Server aber nicht als rohe Koordinatenfolge dauerhaft abgelegt. Es gibt keine Werbung, Diagnoseprofile oder Analyse persönlicher Reflexionsantworten. Öffentlich erscheinen der Ninja-Name und die serverbestätigten Ranglistendaten neuer geeigneter Konten-Open-Runs; der automatische Eintrag wird vor dem Start und in den Datenschutzhinweisen erklärt. Historische Runs werden nicht gesammelt nachveröffentlicht. Das ist keine rechtliche Zertifizierung; Betreiber müssen eigene Hosting- und Datenschutzhinweise ergänzen.

## Rangliste und Grenzen

Die **neue API v3** startet einen konto- und seedgebundenen Lauf und simuliert das begrenzte Eingabeprotokoll mit denselben Spielregeln erneut. Sie übernimmt keine vom Browser behauptete Punktzahl. Neue reguläre Konten-Open-Runs mit `open-v2`, gültigen Punkten und regulärem Ende durch verbrauchte Herzen werden nach erfolgreicher Serverprüfung automatisch eingetragen. Eine kontogetrennte lokale Warteschlange speichert nur Run-IDs und wiederholt bei Verbindungsproblemen die geschützte API-Anfrage; keine Punktwerte werden daraus übernommen. Wiederholte Übermittlung erzeugt keinen doppelten Eintrag. Pro Konto wird die beste veröffentlichte Leistung verglichen.

Replay-Prüfung erschwert einfache Scorefälschung, ist aber kein Schutz gegen jedes automatisierte Spiel. Das Prüfprotokoll ist technisch auf 40.000 Befehle und 2 MiB begrenzt; ein darüber hinausgehender Run bleibt spielbar, wird aber als ungewertete Übung geführt. Eine Rangliste ohne Einträge bleibt leer. Gast-/Übungsruns und kontrollierte Abbrüche werden nicht als geprüft veröffentlicht.

Das neue Wochenpodium läuft Montag 00:00 UTC bis Montag 00:00 UTC. Ein Ergebnis muss in derselben Woche beendet und veröffentlicht werden; pro Konto zählt die beste Leistung. Nach dem Wochenwechsel wird das Ergebnis serverseitig eingefroren. Die drei unterschiedlichen Siegerkonten können 100, 60 beziehungsweise 30 Münzen ausdrücklich und genau einmal abholen. Admin-Testkonten sind serverseitig von Ranglisten und Wettbewerbsprämien ausgeschlossen. Einrichtung und Betriebsdetails stehen in [Admin-Testkonto und Wochenpodium](../server/NINJA_ADMIN_AND_PODIUM.md); private Zugangsdaten bleiben außerhalb des Repositorys. Die private Bootstrapkonfiguration wurde vor dem erfolgreichen Serverstart gesetzt und danach entfernt. Die interaktive Betreiberanmeldung in Produktion ist nicht Teil der Online-Abnahme; Rollen und Testbudget sind lokal geprüft.

**Öffentliche v3-Konten und dauerhafte Speicherung sind geprüft:** Die [Zwei-Konten-/Neustartabnahme vom 24. November](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/45445114118) bestätigt Profile, Wallet, Inventar und gemeinsame Rangliste nach tatsächlichem Prozessneustart. Konten unter der neuen Hauptadresse nutzen weiterhin denselben v3-Dienst und dieselbe Datenbank. Die frühere Render-v2-Demorangliste bleibt ein **separater, historischer Dienst**; deren Daten wurden nicht automatisch zu verifiziertem v3-Guthaben migriert. Keine Zugangsdaten befinden sich in `accounts-config.json`. [Cloud-Betrieb und Tests](../server/NINJA_ULTIMATE_CLOUD_SETUP.md).

## Konfiguration

`.env.example` zeigt gewählte Vorgaben ohne Secrets. Optional nach `.env` kopieren; `serve:ninja` lädt sie automatisch.

| Variable | Lokal / Bedeutung |
|---|---|
| `HOST` | `127.0.0.1`; öffentliche Bindung braucht explizite Origins |
| `PORT` | `8083` |
| `DATA_DIR` | `./server/data`, dauerhaft wiederverwenden und sichern |
| `ALLOWED_ORIGINS` | Zusätzliche exakte Ursprünge, kommagetrennt; HTTP nur localhost |
| `NODE_ENV` | `production` erzwingt sicheren Betrieb |
| `DURABLE_STORAGE` | Produktion: `1` nur bei tatsächlich persistentem Mount |
| `TRUST_PROXY` | Produktion: `1` nur hinter kontrolliertem TLS-Reverse-Proxy |
| `REQUIRE_HTTPS` | `1` verlangt vom kontrollierten Proxy gesetztes HTTPS-Signal |

Keine Secrets gehören in die öffentliche Accounts-Konfiguration. Die Browser-API nutzt Bearer-Header und keine impliziten Auth-Cookies. CORS, Raten- und Größenlimits ergänzen die Authentifizierung; sie ersetzen sie nicht.

## Prüfen und paketieren

```bash
npm run test:ninja
npm test
npm run build:ninja
npm run package:ninja
```

Optionaler wiederholbarer Chromium-Abnahmelauf (lokalen Dienst zuerst starten):

```bash
npm run test:ninja:browser
```

Er prüft fünf Breiten, Einstellungen, Navigation, Tastentraining, echte Touch-/Mausschnitte, Pause und ruhiges Dojo und legt Screenshots/JSON unter `test-results/ninja-browser` ab. Falls Chromium fehlt: `npx playwright install chromium`; alternativ `NINJA_CHROMIUM` auf einen installierten Browser setzen. `NINJA_BASE_URL` erlaubt einen anderen lokalen Testport.

Das ZIP enthält alle benötigten Bilder, beide Sprachen, Homepage, Bundle und einen eigenen Offline-Cache. Es enthält keine Kontodatenbank oder echten Zugangsdaten. [Tatsächlich ausgeführte Tests, Bildschirmgrößen und offene Nachweise](TEST_REPORT.md). Emulierte Touchbedienung ist kein physischer iPhone-Test; Verständlichkeit mit Jugendlichen und die Zielbildrate auf einem festzulegenden realen Gerät müssen gesondert erhoben werden.

## Aufbau

`src/game.js` simuliert Regeln; `progression.js`, `adventure.js`, `journey.js` halten zentrale Kataloge. `renderer.js` zeichnet, `audio.js` erzeugt Musik, `i18n.js` übersetzt die Darstellung. `accounts.js` spricht die API, `verified-run.js` protokolliert Runs, `account-ui.js` zeigt Formulare. `practice.js` ist die getrennte ungewertete Tastenübung. `server/ninja-service.mjs` liefert HTTP und statische Dateien; `ninja-auth.mjs` authentifiziert, `ninja-store.mjs` verwaltet SQLite, `ninja-postgres-store.mjs` PostgreSQL und `ninja-game-service.mjs` validiert Fortschritt und Läufe.

Projektteam laut Auftrag: Matteo Müller – Frontend; Kevin Brugger – Backend; beide programmieren. Daraus folgt keine Behauptung über die Urheberschaft einzelner Codezeilen.


### Gastprofil-Löschung bei Ausfall der alten Rangliste

Bei einem Gastprofil mit historischem v2-Ranglisteneintrag wird zuerst dessen Online-Löschung versucht. Ist der alte Dienst nicht erreichbar, bleibt das Gastprofil zunächst unangetastet. Danach kann der Spieler ausdrücklich eine **nur lokale** Löschung bestätigen. In diesem Fall können alte veröffentlichte Ranglisteneinträge weiterhin online bestehen; die alte Löschberechtigung bleibt zur späteren Wiederholung auf diesem Gerät gespeichert. Diese lokale Ausnahme betrifft **nicht** die separate serverseitige v3-Kontolöschung.

Die öffentliche Homepage beschreibt 18 Hauptmissionen plus acht Zusatzherausforderungen; vorhandene Spielstände und Missions-IDs bleiben unverändert. Nach Änderungen an `src/` müssen `npm run build:ninja` und `npm run package:ninja` ausgeführt und die erzeugten Release-Dateien vor einer Pages-Veröffentlichung mit eingecheckt werden.


### Historisch: Version 3.1.0 – Release-Ablauf

Für die frühere Veröffentlichung wurden Build- und Service-Worker-Version auf **3.1.0** gesetzt und die Downloadlinks auf `downloads/Notification-Ninja-3.1.0.zip` umgestellt. Das beschreibt den damaligen Ablauf. Der aktuelle Versionsstand, das Paket und die tatsächlich ausgeführten Freigabeprüfungen stehen im [3.18-Bericht](PATCH_3_18.md) und in [QA_3_18.json](QA_3_18.json); der [3.13.1-Abschlussbericht](EXPANSION_3_13.md) bleibt historischer Nachweis. Ein ZIP enthält keine serverseitigen Konten.

```bash
npm ci
npm run build:ninja
npm run test:ninja
npm run package:ninja
```
