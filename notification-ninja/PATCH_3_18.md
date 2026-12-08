# Notification Ninja 3.18.0 – Eigene Aktionen und privates Testkonto

Stand: 8. Dezember 2026 (Europe/Vienna). **3.18.0 ist öffentlich ausgeliefert und geprüft; das private Produktiv-Testkonto ist eingerichtet und serverintern verifiziert.** Der vollständige Nachweis steht in [QA_3_18.json](QA_3_18.json). Zugangsdaten liegen ausschließlich in der privaten Übergabedatei außerhalb des Repositorys.

## Erkennbare Aktionen für zwölf Skins

3.17 bewegte Kleidung und freie Hände unterschiedlich, aber die Figuren wirkten ähnlich. Alle Figuren desselben Skins verwendeten zudem dieselbe Animationszeit. 3.18 ersetzt die kleinen Variationen durch eigene Requisiten und mehrphasige Aktionen:

| Skin | Signaturaktion |
| --- | --- |
| Ninja Mint | Katana ziehen, Kreuzschnitt, Gegenschnitt und auffangen |
| Solar Slice | Sonnenschild anheben, abstützen und vorstoßen |
| Arctic Focus | Drei Eiskristalle wachsen lassen und auflösen |
| Violet Flow | Cyber-Tonfa mit Aufwärts- und Gegenschlag |
| Morgenwind | Fünf Fächerrippen öffnen, schwenken und schließen |
| Schatten-Ninja | Rabenflügel entfalten und eine Feder auffangen |
| Großmeister | Drei schwebende Kunai mit einem Ki-Siegel lenken |
| Fokus-Fuchs | Origami-Fuchs beschwören und mit dem Schweif spielen |
| Nachtwächter | Mondbogen spannen, zielen und lösen |
| Lotuswächter | Fünf Lotusblätter aus einer Knospe entfalten |
| Glutfuchs | Dreiteilige Glutkrallen-Kombo mit Flammenschweif |
| Gezeitengeist | Eine segmentierte Wasserpeitsche anheben, schwingen und einholen |

Die Aktionen besitzen eigene Zeitabläufe. Schon ihre Ruhepose zeigt die Requisite; Seltenheit bleibt rein kosmetisch. Eine zweite Bildprüfung hat Schild, Flügel, Klingen und Peitsche neu gestaffelt und die fünf schwächeren Ruheposen auch bei 75 × 82 Pixeln vergrößert. Die tatsächlichen SVG-/Canvas-Bilder und Graustufenansichten wurden unabhängig begutachtet.

Jede Figur im Trupp bekommt eine eigene kosmetische Phase. Eine native Gegenprobe ersetzt ausschließlich den visuellen Figurenindex durch null: Figur null muss bildgleich bleiben, die anderen müssen sichtbar unterschiedliche Posen haben. Dieselbe Gegenprobe muss bei ruhigen Effekten und reduzierter Bewegung wieder bildgleich werden. 540 Fälle sind bestanden. Spielzeit, echte Wurfhand und physikalischer Abwurfpunkt werden dafür nicht verändert.

## Durchgehende Arme und fester Boden

Eine zusätzliche Zwischenbildprüfung fand einen Fehler, der an den fertigen Schlüsselposen unsichtbar war: Ein Winkelwechsel über ±180 Grad ließ den SVG-Oberarm fast eine volle Runde drehen. Kontinuierliche Winkel verhindern diesen Umweg. 624 exakte Gelenk-/Requisitenmatrizen an 96 Schlüsselposen und 252 Zwischenbildproben sind bestanden. Die maximale Abweichung der Oberarm-Mittellinie beträgt 7,431 Quellkoordinaten innerhalb der 25 Einheiten breiten Armkontur; das Handgelenk bleibt exakt verbunden.

1.008 Canvas-Zustände mit vier Welten, ein bis drei Figuren und mehreren Wurfphasen prüfen die festen Sohlen und unveränderte Wurfhand. 48 zusätzliche Bodenproben prüfen sichtbare Kontakt- und Körperschatten. Die Darstellung verändert keine Spielregeln oder Server-Replays.

## Privater Admin-Testzugang

Der bestehende serverinterne Bootstrap hat das angeforderte frische Produktiv-Testkonto atomar mit einer Milliarde Testmünzen und aktivierter unbegrenzter Testwährung sowie zwölf Skins, vier Welten und 18 Fähigkeiten einschließlich sechs Supers eingerichtet. XP, Spielstatistiken und Karriereabschlüsse werden dabei nicht erfunden. Bereits vorhandene Konten werden nicht überschrieben; normale Registrierung kann keine Adminrechte vergeben. Admin-Testläufe bleiben außerhalb der gewerteten Rangliste.

Die offiziellen Provider-Anwendungsprotokolle bestätigen die tatsächliche Erstellung sowie die serverinterne Prüfung des Passworts, der Adminrolle, des dauerhaften Wallets und des vollständigen Testinventars. Die dabei angelegte Testsitzung wurde sofort widerrufen. Anschließend wurden alle drei vorübergehenden Bootstrap-Variablen entfernt; der API-Prozess wurde mit derselben Revision neu gestartet und ist live. Der öffentliche Nachweis übernimmt ausschließlich Prüfergebnisse, Mengen und Deployment-Kennungen. Er enthält keine Kontokennung oder Zugangsdaten. Diese serverinterne Authentifizierungsprüfung ist kein Produktiv-HTTP-/Browser-Admin-UI-Test.

Die separate lokale native Prüfung mit synthetischen Konten am tatsächlichen HTTP-Server ist bestanden: zwei Browserkontexte bei 390 Pixeln/Deutsch und 1.280 Pixeln/Englisch, jeweils Anmeldung und alle zwölf Skins sowie sechs Supers ausrüsten, tatsächlicher Serverneustart, erneute Anmeldung und Abmelden mit Sitzungswiderruf. Alle vorübergehenden SQLite-Kontodaten wurden gelöscht. Dieser lokale UI-Nachweis und die serverinterne Produktivkonto-Prüfung haben unterschiedliche Prüfumfänge.

## Prüfungen und Veröffentlichung

- 756 Repositorytests mit SQLite und tatsächlichem PostgreSQL 17 bestanden; keine Fehler oder übersprungenen Tests.
- Alle nativen Figurenprüfungen, sechs tatsächlich gespielte kurze Dojo-Runden, 446 Menüwechselprüfungen und 64 Homepage-Fälle mit 428 Sprachwechseln sind bestanden.
- Build, statische Website mit 88 Dateien und Offline-ZIP sind erstellt. Die ZIP hat SHA-256 `83c7f22e3966b0022890a8cadee13eb349bf5e8455918ae2dec7926126206248`.
- Alle 15 [CI-Jobs](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/48147658801), [Build und Asset-Veröffentlichung](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/48147658800) sowie die [öffentliche Read-only-Abnahme](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/48147658901) sind für die Laufzeitrevision `9d2ca450458f7ccc5e8e3142be0d19848b49afd4` erfolgreich abgeschlossen.
- Die öffentliche Abnahme vergleicht alle 88 Dateien per SHA-256 mit dem exakt dafür gebauten Stand und prüft 126 Gastzustände bei 360/1.280 Pixeln, DE/EN und drei Themes. API v3, dauerhaftes PostgreSQL und CORS sind bestätigt; dieser öffentliche Workflow schreibt keine Produktivdaten.
- Die bestehende statische Website und der nach Entfernung der Bootstrap-Variablen neu gestartete API-Prozess melden beim Provider dieselbe Laufzeitrevision. Die sicheren Deployment-Kennungen und die tatsächliche Produktivkonto-Einrichtung stehen in [QA_3_18.json](QA_3_18.json).
- Die vorherige 3.17-ZIP ist unverändert erhalten. Bestehende Konten, alte Umgebungen und Spielstände bleiben erhalten. Es werden ausschließlich die vorhandenen kostenlosen Dienste verwendet.

Die nativen Prüfungen verwenden Chromium und emulierte Bildschirmgrößen; physische Handytests und Tests mit Jugendlichen sind getrennte offene Nachweise. Es wird keine vollständige Ruckelfreiheit auf jedem Gerät behauptet.
