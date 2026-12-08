# Notification Ninja 3.18.0 – Eigene Aktionen und privates Testkonto

Stand: 8. Dezember 2026. **Lokal vollständig gebaut und gezielt geprüft; öffentliche Abnahme und Einrichtung des angeforderten Produktiv-Testkontos stehen noch aus.** Der fortgeschriebene Nachweis steht in [QA_3_18.json](QA_3_18.json). Zugangsdaten gehören ausschließlich in die private Übergabedatei außerhalb des Repositorys.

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

Der bestehende serverinterne Bootstrap kann ein frisches Testkonto atomar mit einer Milliarde Testmünzen, zwölf Skins, vier Welten und 18 Fähigkeiten einschließlich sechs Supers ausstatten. XP, Spielstatistiken und Karriereabschlüsse werden dabei nicht erfunden. Bereits vorhandene Konten werden nicht überschrieben; normale Registrierung kann keine Adminrechte vergeben. Admin-Testläufe bleiben außerhalb der gewerteten Rangliste.

Beim vorübergehend konfigurierten Bootstrap prüft der Server das echte Passwort, die Adminrolle, das Wallet und das Inventar. Die dabei angelegte Testsitzung wird sofort widerrufen. Nur boolesche Prüfergebnisse, Mengen und eine nicht geheime interne Kennung dürfen ins Betriebsprotokoll. Nach der Einrichtung werden die drei Bootstrap-Variablen entfernt und der API-Prozess erneut mit derselben Revision gestartet. Der öffentliche Nachweis dokumentiert keine Zugangsdaten.

Die lokale native Prüfung mit einem synthetischen Testkonto ist bestanden: Anmeldung, alle zwölf Skins und sechs Supers ausrüsten, Serverneustart, erneute Anmeldung und Abmelden bei 390 Pixeln/Deutsch und 1.280 Pixeln/Englisch. Alle vorübergehenden Kontodaten wurden gelöscht. Dies ist vom anschließend separat nachzuweisenden privaten Online-Testkonto zu unterscheiden.

## Prüfungen und Veröffentlichung

- 756 Repositorytests mit SQLite und tatsächlichem PostgreSQL 17 bestanden; keine Fehler oder übersprungenen Tests.
- Alle nativen Figurenprüfungen, sechs tatsächlich gespielte kurze Dojo-Runden, 446 Menüwechselprüfungen und 64 Homepage-Fälle mit 428 Sprachwechseln sind bestanden.
- Build, statische Website mit 88 Dateien und Offline-ZIP sind erstellt. Die ZIP hat SHA-256 `83c7f22e3966b0022890a8cadee13eb349bf5e8455918ae2dec7926126206248`.
- Vollständige CI, öffentliche Dateivergleiche und die tatsächliche Online-Admin-Einrichtung sind noch offen und werden nur anhand echter Nachweise ergänzt.
- Die vorherige 3.17-ZIP ist unverändert erhalten. Bestehende Konten, alte Umgebungen und Spielstände bleiben erhalten. Es werden ausschließlich die vorhandenen kostenlosen Dienste verwendet.

Die nativen Prüfungen verwenden Chromium und emulierte Bildschirmgrößen; physische Handytests und Tests mit Jugendlichen sind getrennte offene Nachweise. Es wird keine vollständige Ruckelfreiheit auf jedem Gerät behauptet.
