# Notification Ninja 3.15.0 – Drei Moves. Dein Fokus.

Stand: 2. Dezember 2026. Implementierung und lokale Prüfung abgeschlossen; Veröffentlichungsnachweise werden nach der Abnahme ergänzt.

## Schneller spielen

Nach der verpflichtenden Zeitwahl beginnt beim ersten Gast-/Kontoprofil ohne gespielte Runden eine kurze spielbare Einführung: Ablenkung schneiden, ein hilfreiches Schulbuch durchlassen und zwei Karten zur Combo verbinden. Es gibt echte Wischgesten sowie große Tasten und Tastaturalternativen. Die Übung kann direkt zum Hub verlassen und später in den Einstellungen wiederholt werden. Die längere, überspringbare NIM-Geschichte ist dort freiwillig erreichbar; sie startet nicht mehr automatisch.

## Spürbare, faire Treffer

Gerichtete Schnittmarken, Partikel, kurze Pausen der abgetrennten Teile und aufeinander abgestimmte Web-Audio-Klänge verstärken richtige Schnitte. Combos verändern die Tonhöhe, nicht die Lautstärke. Die visuellen Pausen dauern maximal 48 Millisekunden und betreffen keine lebenden Ziele, Eingaben oder Spielzeit. Ruhemodus und reduzierte Bewegung begrenzen neue Effekte. Die Ranglistenregeln und Serverprüfung bleiben gleich.

NIM gibt kurze situationsbezogene Hinweise statt wiederholter langer Unterbrechungen: maximal vier pro Runde, zwölf pro Besuch, mit mindestens 18 Sekunden Abstand. Wiederkehrende Münz-, Flow- und Super-Erklärungen unterbrechen den Spielfluss nicht mehr; ausführliche Hilfe bleibt erreichbar.

## Drei unterschiedliche Dojo-Moves

In jeder der drei Weltansichten gibt es eine freie Übung, auch vor dem Kauf des Spielorts:

- **Lernen:** Sicherheitswarnung, Aufgabe und laute Ablenkungen in eine sinnvolle Reihenfolge bringen.
- **Gaming:** animierte Team-Signale beobachten und als Folge zurückgeben.
- **Schlafen:** einem Laternenpfad folgen und anschließend drei Sekunden ruhig halten. Große Tasten bieten eine Alternative zur Geste.

Diese Übungen erzeugen keine Münzen, XP, Freischaltungen oder Ranglistenpunkte. Zeitablauf pausiert sie und blockiert die Eingabe, bis neue Zeit gewählt wird. Rückkehr und Browsernavigation führen zur vorherigen Weltansicht.

## Ein bewusster Abschluss

Eine Minute vor Ablauf erscheint ein kurzer, nicht blockierender Hinweis; bei einer gewählten Minute erfolgt er 30 Sekunden vorher. Verborgene Tabs zählen weiterhin nicht. Nach Ablauf bleibt die verpflichtende Wahl zwischen neuer Zeit und Homepage bestehen. Eine bereits selbst pausierte Runde startet dabei nicht automatisch.

Die Homepage bleibt mit einem Klick erreichbar und zeigt einmalig einen kompakten Rückblick mit tatsächlich gemessener Zeit, gegebenenfalls richtigen Entscheidungen oder abgeschlossenen Runden und der nächsten verfügbaren Hauptmission. Die Übergabe bleibt im Tab, verfällt nach zehn Minuten und wird beim Anzeigen verbraucht. Keine erfundenen Erfolge oder Belohnungen.

## Eigene Posen, lesbare Oberflächen

Alle zwölf Skins haben eigene Silhouetten, Stützarmposen und Schalbewegungen. Canvas-Spielfigur und Garderoben-Vorschau verwenden dieselben Formen. Seltenheitseffekte bleiben dezent und rein kosmetisch; reduzierte Bewegung stoppt die neuen Animationen. Ein bestehender Kontrastfehler an der Anprobe wurde korrigiert.

Deutsch und Englisch, schmale Hochformate und Querformate sowie Relaxed, Dark und Noir wurden in den neuen Komponenten geprüft. Auch ein bisheriger Kontrastfehler beim Umschalten der Sprache wurde behoben: Text und Fläche wechseln gleichzeitig; Tastaturfokus bleibt sichtbar.

## Nachweise und Grenzen

- 719 Repositorytests bestanden, keine Fehler oder übersprungenen Tests, mit tatsächlichem lokalem PostgreSQL 17 und SQLite.
- Isolierter Zwei-Konten-Lebenszyklus in beiden Datenbanken bestanden: 18 servergeprüfte Missionen, verdiente Münzen, gleichzeitiger idempotenter Kauf, getrennte Profile, öffentliche Open Runs, MFA, echter Prozessneustart und Löschung sämtlicher Testdaten. Dieser Test verwendet simulierte Spielbefehle und eine kontrollierte Uhr; er ist keine manuelle Spielrunde und kein erneuter Produktivtest.
- 1.232 UI-Zustände in der breiten Seiten-/Kontenprüfung sowie 132 zusätzliche Seiten-/Dialogprüfungen und 216 HUD-Darstellungsfälle bestanden; keine gefundenen Fehler.
- 20 native Zeitwahl-/Ablauffälle, sechs abgeschlossene Dojo-Übungen im tatsächlichen Spiel und ein zusätzlicher Homepage-Rückblick-Ablauf bestanden.
- 18 statische Ausfallfälle bei 320/768/1440 Pixeln bestanden: blockierte Verbindung, JSON-503 und Render-Ladeseite. Frischer Gaststart ohne API-Abhängigkeit, gemessene Startzeit 482–868 Millisekunden.
- 13 Release-/Offline-Prüfungen des endgültigen Builds bestanden. Die neue ZIP hat SHA-256 `07aae58301507c242a76da0b8f8c3b9faee32f47802a877fc0445007f4cb2ca8`; die 3.14-ZIP bleibt erhalten.
- Neue Komponenten wurden mit echten Browser-Eingaben und emulierten Bildschirmgrößen geprüft. Einzelne Messzahlen und Veröffentlichungsnachweise stehen in [QA_3_15.json](QA_3_15.json).
- Spielstände, Backend-Geschäftsregeln, PostgreSQL-Schema, Preise und Freischaltungen werden nicht zurückgesetzt.

**Noch ausständig:** Tests mit echten Jugendlichen und physischen Handys sowie menschliche Sprecheraufnahmen. Dafür liegen ein [konkreter Jugend-/Gerätetest](../docs/quality/real-device-youth-playtest.md) und ein [Sprecherbriefing DE/EN](../docs/quality/nim-human-voice-brief.md) bereit. Die acht vorhandenen Intro-Clips sind weiterhin synthetische Figurenstimmen. Browseremulation belegt weder Akkulaufzeit noch Verhalten jedes realen Geräts. Es wurden keine kostenpflichtigen Ressourcen oder Aufnahmen beauftragt.
