# Notification Ninja 3.14.0 – Deine Zeit. Dein Move.

Stand: 28. November 2026. Veröffentlicht unter **https://notification-ninja.onrender.com/**, Quellstand `f1edbb227d82a51b999159b3a8d936c9dd0e7be3`. [Öffentliche Abnahme](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/46180074785) erfolgreich; alle erforderlichen CI-Prüfungen sind erfolgreich.

## Spielzeit bewusst wählen

Vor jedem Spieleinstieg wählst du 5, 10, 15, 20 oder 30 Minuten; eigene ganze Minuten von 1 bis 120 sind ebenfalls möglich. Die Auswahl wird nicht als Freifahrtschein für spätere Besuche gespeichert. Auch die Rückkehr über den Browser-Zurück-Cache verlangt eine neue Wahl.

Die Zeit zählt im sichtbaren Spiel einschließlich Hub, Menüs und Intro. Verborgene Tabs zählen nicht. Nach Ablauf pausieren Runde und Intro. Das Fenster lässt sich weder per Escape noch durch Klicks außerhalb oder eine Aktion im Hintergrund schließen. Du wählst neue Zeit oder kehrst zur Homepage zurück. Eine bereits selbst pausierte Runde startet durch die neue Zeitwahl nicht automatisch. Die bisherige optionale Erinnerungs-Einstellung entfällt; deine lokale Statistik aktiver Runden bleibt erhalten.

## Weniger lesen, schneller verstehen

Spielmodi, Dojo-Einstiege, Basar, Karriere, Rangliste und Einstellungen verwenden kürzere Hinweise. Preise, Voraussetzungen, gesperrte Missionen, Belohnungen und Datenschutz bleiben sichtbar. Ausführliche Dojo-Tipps und Sensei-Begründungen sind optional aufklappbar. 48 isolierte Ansichtsprüfungen auf Deutsch/Englisch, bei 320/1280 Pixeln und in Relaxed/Dark/Noir bestanden. In den geprüften deutschen Ansichten sank der sichtbare Text im Basar von 106 auf 80 Wörter und auf der Rangliste von 95 auf 66.

## NIM spricht als Figur

Acht feste deutsche/englische MP3-Clips ersetzen die geräteabhängige Browserstimme. Eigene kurze Ninja-Sätze, abgestimmte Szenen und definierte Wiedergabe passen ins überspringbare 20-Sekunden-Intro. Lautstärke, Stummschaltung, Pause und Abbruch werden berücksichtigt; bei fehlendem Audio bleiben Untertitel erhalten. Alle Clips passen mit mindestens 0,2 Sekunden Reserve in ihre Szene. Insgesamt rund 327 KB Audiodaten.

Die Clips wurden lokal synthetisch erzeugt; es handelt sich nicht um eine menschliche Sprecheraufnahme. Modellprovenienz, CC0-Datenquellen und Generierung stehen in [Narration-Credits](assets/narration/README.md). Modelle, Trainingsaufnahmen und Programme sind nicht Bestandteil des Spiels. Es wurde kein kostenpflichtiger Sprachdienst verwendet.

## Konten und bestehende Daten

Gespeicherte Konten werden nach der anfänglichen Zeitwahl im Hintergrund geprüft. Ein unveränderter Direktaufruf wie `#weekly` wird anschließend mit dem echten Konto dargestellt. Eine verspätete Antwort ersetzt keine inzwischen gestartete Gastrunde oder geänderte Navigation. Die bewusste Wahl des Gastmodus entfernt die lokale Kontositzung auch bei direktem Fragmentwechsel. Eine Antwort während einer asynchronen Einstellungsreparatur wird vor dem Einsetzen erneut geprüft. Ein veralteter Ergebnislink darf nach erfolgreicher Kontoprüfung zum Hub zurückführen, wenn zuvor ohnehin nur Startseite/Hub angezeigt wurden; echte Gast-Ergebnisse oder laufende Runden werden dabei nicht ersetzt.

Backend-Geschäftsregeln, PostgreSQL-Schema, Münzen, Inventar und vorhandene Spielstände werden nicht zurückgesetzt. Die frühere öffentliche Zwei-Konten-/Neustartabnahme bleibt ein historischer Nachweis des unveränderten Backends; die neue UI-Abnahme ersetzt diesen Test nicht.

## Prüfung und Veröffentlichung

- 663 Repositorytests bestanden, keine Fehler oder übersprungenen Tests; mit tatsächlichem lokalem PostgreSQL und SQLite.
- 11 Modelltests und 18 native Dialogfälle für Zeitwahl, Ablauf, Fokus, Eingabesperre und Browser-Zurück-Cache bestanden.
- Acht Sprachclips wurden in Chromium vollständig dekodiert und abgespielt; Pause, Abbruch und Sperrfenster wurden geprüft.
- 20 native Fälle im tatsächlichen Spiel bestanden: Zeitwahl und Wiedereinstieg bei 320/768/1440 Pixeln, DE/EN und allen drei Themen sowie Ablauf während echtem Intro, Gastrunde und Kontofenster. Mindestkontrast 5,32:1; keine JavaScriptfehler oder Fortschrittsgutschriften während der Sperre.
- Zwei tatsächlich gespielte lokale Konten-Open-Runs mit echten Wischgesten bestanden: automatischer geprüfter Eintrag mit 900 beziehungsweise 500 Punkten, Erhalt nach Neuladen und erneuter Zeitwahl, beide Testkonten und Einträge anschließend gelöscht. Keine manuelle Veröffentlichung oder erfundenen Fortschrittswerte.
- Vier echte lokale Kontoabläufe mit 60 Ansichten und vier verzögerten Profilantworten bestanden. Alle fünf synthetischen Konten wurden gelöscht; keine Produktivanfragen.
- 18 neue statische Kaltstart-/Ausfallfälle bestanden, einschließlich blockiertem Backend, JSON-503 und Render-HTML-503. [Öffentliche Nachprüfung](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/46180074785) erfolgreich: 83 Dateien per SHA-256 identisch, erwartete Revision und PostgreSQL bestätigt, neue Origin zugelassen sowie 126 öffentliche Browserzustände ohne JavaScript-/Konsolen-/CSP-Fehler oder erkannte Übersetzungslücken.

Die neun unabhängigen Browser-Suiten der CI laufen jetzt auf separaten Standard-Runnern mit eigener SQLite-Datei und eigenem Server. Die PostgreSQL- und Neustartprüfungen bleiben im Hauptjob. Die Abdeckung wird nicht reduziert.

## Betriebsgrenzen

Die neue Homepage bleibt https://notification-ninja.onrender.com/ mit getrenntem kostenlosen Konto-Backend. Konten benötigen weiterhin dessen Verbindung; Homepage und Gaststart warten nicht auf den Render-Node-Kaltstart. Die öffentliche Suchmaschinenaufnahme kann nicht garantiert werden. Geräteprüfungen verwenden Browser und emulierte Bildschirmgrößen; sie sind keine Abnahme jedes physischen Geräts.

## Abschließende unabhängige Nachweise

[Gesamtprüfung](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/46180074796) · [Build/Download](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/46180074904) · [Öffentliche Abnahme](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/46180074785)

Alle neun Browser-Suiten sowie der PostgreSQL-/Neustart-, Audio-, Zeitwahl- und Offline-Hauptjob sind erfolgreich. Die separate kontrollierte Produktionskonten-Abnahme wurde nicht erneut ausgeführt und wird nicht als bestanden gezählt. Die letzte Änderung an diesen Nachweisdokumenten verändert keine ausgelieferten Laufzeitdateien; die bereitgestellte Quellrevision bleibt `f1edbb227d82a51b999159b3a8d936c9dd0e7be3`.
