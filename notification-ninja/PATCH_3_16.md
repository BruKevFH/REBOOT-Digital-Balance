# Notification Ninja 3.16.0 – Fester Stand und ruhigeres Spielen

Stand: 3. Dezember 2026. Lokale Implementierung und Prüfungen; die öffentliche Abnahme wird nach der Veröffentlichung ergänzt.

## Ninjas stehen auf dem Boden

Die bisherige Wurfhocke verschob auch Schuhe und Schatten. Nun bleiben beide Sohlen und die engen Kontaktschatten auf einer festen Bodenhöhe. Die Knie federn, während Oberkörper, Wurfhand und physikalischer Abwurfpunkt ihre bisherigen Koordinaten behalten. Im Balance Master bietet eine durchgehende Stein-Vorfläche am unteren Bildrand Boden statt Wasser unter den Füßen. Die neue Geometrie betrifft ausschließlich die Darstellung; Spielregeln und Server-Replay ändern sich nicht.

756 native Canvas-Zustände prüfen drei Bildschirmgrößen, vier Welten, ein bis drei Ninjas, drei Skin-Silhouetten und sieben Wurfphasen. Die tatsächlichen Boot-Pixel bleiben über die Phasen gleich. 25 passende Modell-/Wurfregressionstests bestanden. Die gemessene reine Renderer-Fixture ist keine Messung der Gesamtbildrate eines Smartphones.

## Weniger Text während der Runde

Eine kurze Schneiden-/Durchlassen-Beispielkarte ersetzt den wiederholten Erklärabsatz vor einer Runde. Ziele, Herzen, Freischaltbedingungen und der Ranglistenhinweis bleiben vorhanden; zusätzliche Beispiele und Bossphasen sind aufklappbar.

Laufende Runden öffnen keine automatischen Erklärfenster. Große Erfolgsanzeigen warten auf das Rundenende. Schnitte behalten Canvas-Punkte, Klang, Schnittspur und Partikel; der zusätzliche Satz bei jedem Treffer und der doppelte Münz-Banner entfallen. Combo- und Super-Rückmeldungen bleiben kurz. Fehler erklären weiterhin knapp, warum ein Herz verloren ging oder ein Schild geholfen hat.

NIM spricht höchstens zweimal pro Runde und sechsmal pro Besuch, mit mindestens 30 Sekunden Abstand. Seine Hinweise sind höchstens fünf Wörter lang. Die kleine Karte weicht ganzen Figuren und Bedienelementen aus; wenn kein freier Platz bleibt, wird sie ausgeblendet. 144 native Ansichten und 2.032 Caption-Prüfungen bestanden, mit einem gemessenen Mindestkontrast von 11,057:1.

## Sprach- und Designwechsel mit weniger Arbeit

Unveränderte Einstellungen, Attribute und Texte werden nicht ständig neu geschrieben. Der Übersetzungsbeobachter erkennt eigene Änderungen und verarbeitet verschachtelte neue Teilbäume nur einmal. Direkte HUD-Schreibzugriffe behalten die deutsche Quellfassung, damit auch ein englischer Erststart sofort korrekt zurückwechseln kann.

Bilinguale Ansichten werden bei einem Sprachwechsel im bestehenden DOM aktualisiert. Formulare, Auswahlrichtung, Checkboxen, geöffnete Details, Fokus, Scrollposition und SVG-Elemente bleiben erhalten. Unveränderte Grafiken werden beim Abgleich übersprungen. Zehn native Patch-Prüfungen inklusive 100 Sprachwechseln und wechselnden Formularzeilen bestanden.

Im ungefähr 1,3 Sekunden langen Abschnitt einer aktiven englischen Runde sank die Zahl der unnötigen stabilen HUD-Textschreibvorgänge im Vergleich von 120 beziehungsweise 130 auf null. In der sequentiellen Vergleichsprüfung bei 320/1280 Pixeln sanken die DOM-Änderungen der Umschaltfenster um mehr als die Hälfte. Die endgültigen Vergleichswerte einschließlich Bearbeitungszeiten stehen in QA_3_16.json. 446 native Prüfungen bestanden ohne Befund; einschließlich sofortiger Sprachwechsel nach englischem Erststart, pausierter HUD-Anzeige und erhaltener Formulareingaben. Die native Vergleichsprüfung misst auch Frame-Abstände, Long Tasks und Layoutänderungen. Diese Zeitwerte hängen von Browser, Hardware und gleichzeitiger Last ab; daraus folgt keine garantierte Bildrate oder vollständige Ruckelfreiheit auf jedem Gerät. Unterschiedlich lange deutsche und englische Texte können weiterhin ihren normalen Platzbedarf ändern.

## Validierung und Grenzen

Die endgültigen Zahlen, Build-Hashes und Veröffentlichungsnachweise stehen in [QA_3_16.json](QA_3_16.json). Die vorherige 3.15-ZIP bleibt erhalten. Bestehende Konten, Münzen, Inventar und Spielstände werden nicht zurückgesetzt. Es werden keine neuen kostenpflichtigen Ressourcen eingerichtet.

Die Prüfungen verwenden Chromium und emulierte Bildschirmgrößen. Echte Jugendtests, physische Handy-/Tablet-Messungen und menschliche Sprachaufnahmen wurden weiterhin nicht durchgeführt. Die vorhandenen Test- und Sprecherbriefings bleiben verfügbar.
