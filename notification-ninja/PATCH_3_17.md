# Notification Ninja 3.17.0 – Lebendige Ninjas und eine ruhige Homepage

Stand: 4. Dezember 2026. **Veröffentlicht unter https://notification-ninja.onrender.com/**, Laufzeitrevision `35bfa50878fc82f868c27c2cd8658a54a594159e`. Alle fünfzehn [CI-Jobs](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/47337512754), [Build und Download](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/47337512568) sowie die [öffentliche Auslieferungsprüfung](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/47337512673) sind erfolgreich. Die vollständigen Nachweise stehen in [QA_3_17.json](QA_3_17.json).

## Eigene Bewegung für alle zwölf Looks

Jeder Skin erhält eine eigene Bewegung der freien Hand, des Schals, der Kleidung und seiner Accessoires: vom kleinen Schal-Schwung des Standard-Ninjas bis zu Fuchsschweif, Blüten, Glut und Wellen. Diese Bewegungen erscheinen sowohl in der Canvas-Arena als auch in den SVG-Porträts der Sammlung. Die CSS-Regel, die bisher sämtliche Animationen der kleinen Ankleideraum-Porträts deaktivierte, wurde entfernt.

Die fünf kosmetischen Seltenheiten unterscheiden sich auch durch ihre animierten Verzierungen. Seltenheit verändert weiterhin keine Treffer, Wurfkurven, Preise oder Belohnungen. Sohlen und physikalische Wurfhand bleiben während der neuen Bewegungen an ihren bisherigen Koordinaten. Ruhige Effekte und die Betriebssystemeinstellung für reduzierte Bewegung halten die Darstellung in ihrer gestalteten Ruhepose an.

Die native Pixelprüfung rendert alle zwölf Looks als echtes Canvas und SVG mit den produktiven Ankleideraum-Styles. Zwischen zwei Zeitpunkten ändern sich 1.459–2.869 Canvas-Pixel und 1.128–2.290 Pixel der größeren SVG-Vergleichsansichten. Auch bei der echten Miniaturgröße von 75 × 82 Pixeln bewegen sich alle zwölf Looks sichtbar: 248–468 veränderte Pixel. Bei beiden Bewegungseinschränkungen bleiben die Vergleichsframes unverändert. Die Pixelzählung belegt sichtbare Bewegung in dieser Fixture; sie ist keine Messung der Gesamtbildrate eines Mobilgeräts.

## Sichtbarer Bodenkontakt

Abgeflachte Sohlen, eine erkennbare Kontaktverschattung direkt neben beiden Schuhen und weiche, gerichtete Körperschatten verbinden die Figuren mit dem gemalten Boden. Die Schattenrichtung folgt der Weltbeleuchtung statt der Blickrichtung des Ninjas. Die Steinfläche im Balance Master erhält eine klare Kante, perspektivische Fugen und eine dezente Oberflächenstruktur. Die vorhandenen Innenraumillustrationen bleiben erhalten.

1.008 native Canvas-Zustände prüfen Bildschirmgrößen, vier Welten, ein bis drei Figuren, mehrere Skins und sieben Wurfphasen. Zusätzlich vergleichen 48 Bodenproben die echte Zeichnung mit derselben Szene ohne Figuren: Beide Sohlen und der gerichtete Körperschatten müssen den Boden sichtbar abdunkeln. So genügt eine rechnerisch identische Bodenkoordinate allein nicht mehr, um die Prüfung zu bestehen.

## Freischaltungen kurz feiern

Neu verdiente Erfolge, Looks, Fähigkeiten, Welten, Kulissen und Level erhalten ein eigenes animiertes Siegel mit passender Seltenheitsgestaltung. Während einer laufenden Runde bleibt diese Anzeige klein und erscheint nur an einem freien Randbereich. Sie blockiert weder Wischbewegungen noch Tastaturfokus. Gibt es keinen sicheren Platz neben Figuren, HUD und NIM, wartet sie auf einen freien Bereich. Die größere Belohnungsanzeige bleibt bis zum tatsächlichen Rundenende zurückgestellt.

Die Anzeige läuft regulär 2,6 Sekunden. Höchstens drei weitere Meldungen warten; wiederholte Übermittlung derselben Freischaltung erzeugt keine zweite Feier. Pause, Zeitwahl, Menüs und Profilwechsel räumen die Anzeige auf. Bereits vorhandener Besitz beim Anmelden löst keine neue Freischaltung aus. Die Effekte selbst schreiben keine Münzen, Käufe oder Fortschritte.

77 native Fälle prüfen unter anderem DE/EN, Relaxed/Dunkel/Noir, Hoch- und Querformat, sichere Platzierung, echte Zeigereingaben, Fokus, Warteschlange und reduzierte Bewegung. Vier Modultests und sieben zusätzliche Integrationstests sind bestanden. Die Integrationstests verwenden die tatsächlichen Anwendungshooks und `NinjaGame`, einschließlich eines echten Schnitts, Bestandswechseln und bestätigten Kontoantworten.

## Homepage ohne springende Übersetzungsblöcke

Unsichtbare, für Hilfstechniken ausgeschlossene deutsche und englische Textvarianten reservieren den benötigten Platz gemeinsam in einem CSS-Grid. Die sichtbare Übersetzung bleibt im selben Element. Der Browser berechnet den Platz anhand der tatsächlich verwendeten Schrift, Bildschirmbreite und Textvergrößerung; es gibt keine starren gemessenen Texthöhen oder wiederholte Größenmessschleifen.

Dies gilt auch für die Navigation sowie die dynamischen Anmelde- und Rückblickbereiche. Responsive Regeln verwenden stabile Routenmerkmale, sodass umgeschriebene Spieladressen keine eigentlich ausgeblendeten Navigationslinks zurückbringen. 32 native Fälle mit 364 Sprachwechseln sind bestanden: zehn Breiten von 320 bis 1.920 Pixeln, alle drei Designs, unterschiedliche Scrollpositionen und englischer Erststart. Geprüfte Positionen, Abmessungen, Dokumenthöhe, Scrollposition und Fokus bleiben innerhalb einer Toleranz von einem Pixel erhalten. Kein sichtbares Bedienelement ist horizontal abgeschnitten. Eine zusätzliche unabhängige Prüfung der angemeldeten Homepage und des Sitzungsrückblicks besteht 32 Fälle über acht Breiten und beide Startsprachen, mit gemessener Geometrieabweichung null. Diese dynamischen Ansichten verwenden lokale kontrollierte API-/Rückblick-Fixtures, keine neuen Produktivkonten. Beide Teile laufen zusätzlich als gemeinsame CI-Regression mit 64 Fällen und 428 Sprachwechseln; dieser endgültige lokale Lauf ist ebenfalls grün.

Die offene Datenschutzansicht und eine auf 200 % gesetzte Root-Schriftgröße sind zusätzlich geprüft. Da Teile der Gestaltung feste Pixel-Schriftgrößen verwenden, ist diese Prüfung kein Nachweis einer vollständigen Browser-Textvergrößerung. Die übrigen Menüs bestehen 446 gezielte Sprach-/Designwechselprüfungen; sechs kurze native Dojo-Runden wurden nach der Integration tatsächlich gespielt.

## Prüfstatus und verbleibende Nachweise

- 740 Repositorytests bestanden, keine Fehler und keine übersprungenen Tests, mit tatsächlichem lokalem PostgreSQL 17 und SQLite.
- Die oben genannten nativen Figuren- und Freischaltungsprüfungen sind bestanden. 20 Zeitwahl-/Ablauffälle, zwölf Fälle mit gesperrtem oder fehlerhaftem Backend sowie zwölf gezielte Paket-/Release-/Integrationsprüfungen sind ebenfalls grün.
- Gesamtbuild, Offline-Paket und statische Website sind erzeugt; das statische Paket enthält 88 Laufzeitdateien. Alle fünfzehn CI-Jobs einschließlich des vollständigen Seitendurchgangs und die öffentliche Auslieferungsprüfung sind bestanden. Die ZIP hat SHA-256 `9e9673639d72fb63a0e9674756aed52b5dcb1193ca2f3f6238367bdd8390ecf5`; die geprüfte Laufzeitrevision ist `35bfa50878fc82f868c27c2cd8658a54a594159e`.
- Die bisherige 3.16-ZIP bleibt unverändert erhalten. Konten, Inventar, Münzen, Gastspielstände und die bestehende Datenbank werden nicht zurückgesetzt. Es werden keine neuen kostenpflichtigen Ressourcen eingerichtet.

Chromium mit emulierten Bildschirmgrößen ersetzt keine Prüfung auf echten Handys oder Tablets. Jugendtests und neue menschliche Sprachaufnahmen wurden nicht durchgeführt. Es wird keine geräteübergreifende Garantie vollständiger Ruckelfreiheit behauptet.

## Öffentliche Abnahme

Die öffentliche Prüfung bestätigt API v3 mit dauerhaftem PostgreSQL, CORS für den eigenständigen Webauftritt und 88 veröffentlichte Dateien per SHA-256 gegen den aus genau dieser Revision erzeugten Build. Dazu gehören HTML, CSS, Spielcode, Grafiken, Audiodateien und die ZIP. 126 öffentliche Gastansichten bei 360/1280 Pixeln, DE/EN und allen drei Designs sind ohne erkannte JavaScript-, Konsolen-, CSP- oder Übersetzungsfehler bestanden. Diese Prüfung verwendet ausschließlich Lesezugriffe und erzeugt keine Produktivkonten. Der vorhandene Render-Webdienst bleibt im Free-Tarif; es wurden keine Ressourcen oder Tarife neu angelegt.

Die abschließende Dokumentationsrevision kann nach der genannten Laufzeitrevision liegen. Die veröffentlichten Programmdateien bleiben die oben exakt geprüfte Revision.
