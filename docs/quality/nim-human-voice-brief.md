# NIM · Aufnahmevorlage / Human voice brief

Stand: 01.12.2026. **Vorlage, keine erfolgte Aufnahme.** Die acht vorhandenen Intro-MP3s bleiben ausdrücklich synthetische, lokal vorgerenderte Stimmen. Die neuen situativen NIM-Sprüche sind zunächst kurze Textuntertitel; dafür wird keine menschliche Aufnahme behauptet. Es wurde niemand kontaktiert oder beauftragt.

## Figur und Spielweise

NIM ist ein kleiner Fuchs-Sensei: warm, wach, verschmitzt und auf Augenhöhe mit 13- bis 16-Jährigen. Er beobachtet, statt einen Vortrag zu halten. Ein Lächeln darf hörbar sein. Ein leichter Atem vor einem Schnitt und ein trockener kleiner Triumph geben ihm Charakter. Fehler freundlich auffangen; kein Anschreien, keine Schuldgefühle, kein „nur noch eine Runde“. Keine fremde Figur oder erkennbare Person imitieren.

Je Zeile drei natürliche Takes: **ruhig**, **spielerisch**, **kurz und präzise**. Nicht jeden Satz als lauten Trailer sprechen. Deutsch natürlich und klar, Englisch ebenso natürlich; lieber zwei passende Sprechende als einen erzwungenen Akzent. „NIM“ als ein Wort wie „Nimm“, im Englischen /nɪm/. „Ninja“ nicht betonen, als wäre es eine Marke in einer Werbung.

Die Intro-Figur erzählt aus der Spielerperspektive. Die situativen Texte kommen von Fuchs-Sensei NIM. Bei gleicher Besetzung die Rollen leicht unterscheiden: Spielerfigur neugierig und beweglich, NIM gelassen und sicher. Kein künstlich tiefes Monster-Timbre und kein dauernder Funkfilter.

## Acht vorhandene Intro-Zeilen: exakter Ersatztext

Diese Texte stimmen mit `INTRO_STEPS` und dem bisherigen Audio überein. Die Obergrenze enthält bereits Abstand zum Szenenwechsel. Eine natürliche Aufnahme hat Vorrang vor extremem Beschleunigen; bei Zeitproblemen erst Text, Untertitel und Szenenlänge gemeinsam ändern und prüfen.

| Dateikennung | Deutsch | English | Aufnahme höchstens | Spielweise |
| --- | --- | --- | --- | --- |
| arrival | Psst! Ich bin dein Ninja. Dein Ziel? Du entscheidest! | Psst! Your ninja’s ready. Pick your goal. Let’s move! | 3,8 s | Vertraulich beginnen, dann einladend. |
| focus | Ablenkung? Weg damit! Was dir hilft, lässt du durch. | Distraction? Slice it! Anything that helps gets through. | 4,8 s | Ein präziser Schnitt, zweite Hälfte gelassen. |
| play | Mein Team zählt. Der Endlos-Feed wartet. Fokus macht meine Moves stärker! | Team first. The endless feed can wait. Focus powers my moves! | 4,8 s | Zuversichtlich; keine Verkaufsstimme. |
| rest | Mission geschafft? Pause an! Auch Aufhören ist ein Ninja-Move. | Mission done? Take a break! Stopping is a ninja move, too. | 5,8 s | Anerkennend, Abschluss warm ausklingen lassen. |

Dateien: `ninja-de-arrival.mp3`, `ninja-en-arrival.mp3` usw. im bestehenden Ordner `notification-ninja/assets/narration/`. Die Pausierung, Stummschaltung, Effekte-Lautstärke, Sprachwechsel-Abbruch und Untertitel bleiben erhalten.

## Situative NIM-Zeilen: exakter Aufnahmezettel

Aktuelle Quelle der Untertitel: `notification-ninja/src/nim-coach.js`. Diese Zeilen werden **noch nicht als Audio abgespielt**. Neue Aufnahmen erst nach einer ausdrücklich eingebauten Audio-Zuordnung und Prüfung der Lautstärke-/Pause-Regeln aktivieren. Kurze Takes von etwa 1,2–2,8 s; maximal 3,0 s einschließlich Ausklang.

| Kennung / Anlass | Deutsch | English | Spielweise |
| --- | --- | --- | --- |
| world-study · erstes Lern-Dojo | Dein Ziel zuerst. Dann die Ablenkung. | Your goal first. Then the distraction. | Leise und zielklar. |
| world-gaming · erstes Gaming-Dojo | Team-Signale behalten. Ablenkungen weg. | Keep team signals. Slice distractions. | Teamkamerad statt Ansage. |
| world-sleep · erstes Schlaf-Dojo | Ruhig bleiben. Nur Ablenkungen schneiden. | Stay calm. Slice only distractions. | Entspannt; nicht flüstern müssen. |
| cut · sauberer Schnitt | Zack. Ablenkung weg! | Whoosh. Distraction gone! | Ein kurzer, lächelnder Treffer. |
| keep · Hilfreiches durchgelassen | Gut erkannt. Das darf bleiben. | Good call. That one stays. | Kleine Anerkennung. |
| combo · Serie | Starker Flow. Bleib bei deinem Ziel. | Great flow. Stick to your goal. | Stolz, aber nicht lauter werden. |
| useful-mistake · Hilfreiches erwischt | Das war hilfreich. Lass es durch. | That was useful. Let it through. | Ohne Vorwurf; zweite Hälfte hilfreich. |
| distraction-missed · Ablenkung verpasst | Nächster Versuch. Ein gezielter Schnitt. | Next try. One precise slice. | Ermutigung, kein Drängen. |
| shield · abgefangener Fehler | Dein Schild hilft. Schau aufs Ziel. | Your shield helps. Check your goal. | Sicher und ruhig. |
| steady · ruhige Serie | Ruhige Hand. Klare Entscheidungen. | Steady hands. Clear decisions. | Sehr kleine, zufriedene Beobachtung. |
| steady-sleep · ruhige Schlaf-Serie | So ruhig wie ein Mondsee. | As calm as a moonlit lake. | Bildhaft, weich. |
| steady-gaming · ruhige Gaming-Serie | Team im Blick. Du bleibst fokussiert. | Team in sight. You stay focused. | Kollegial und wach. |
| steady-study · ruhige Lern-Serie | Prioritäten klar. Genau dein Ninja-Weg. | Clear priorities. That’s your ninja way. | Selbstbewusst, nicht dozierend. |

Auch mit späteren Aufnahmen bleiben die Grenzen bestehen: mindestens 18 Sekunden zwischen Sprüchen, höchstens vier pro Runde und zwölf pro Spielbesuch. Verpasste Sprüche werden verworfen. Keine Stimme über einem Zeitwahlfenster, einer Pause oder einer wichtigen Boss-Ankündigung stapeln. Regeln dürfen nie nur akustisch vermittelt werden.

## Aufnahme, Rechte und Einbau

1. Vor dem Aufnehmen Text, Rollen, Sprachen und Namen-/Credit-Wunsch mit der sprechenden Person abstimmen. Eine konkrete schriftliche Freigabe für Schnitt, Normalisierung und Nutzung der Aufnahme im Webspiel, Offline-Download und öffentlichen Quellrepository einholen. Die Freigabe muss das tatsächliche öffentliche Lizenz-/Verbreitungsmodell erlauben. Keine Modelltrainings- oder Stimmklonfreigabe voraussetzen. Keine unterschriebenen Verträge oder personenbezogenen Angaben ins Repository legen.
2. Trockene WAV-Master: Mono, 48 kHz, 24 Bit, 10–15 cm Mikrofonabstand, Popfilter, kein Clipping, keine Hall-/Musikeffekte. Pro Take 100–200 ms Vor- und Nachlauf; zusätzlich etwa zehn Sekunden Raumton getrennt. Quelldateien außerhalb des öffentlichen Repositorys aufbewahren. Nicht auf einem Smartphone-Lautsprecher gegen ein laufendes Spiel aufnehmen.
3. Leicht säubern und Lautheit angleichen, ohne Atmer vollständig zu entfernen oder die Stimme metallisch zu filtern. Ziel etwa −18 LUFS integriert, Spitzen höchstens −2 dBTP; bei so kurzen Zeilen zusätzlich nach Gehör auf gleiche wahrgenommene Lautheit prüfen. Auf Handy, Kopfhörer und leise hören. MP3-Vorschlag: Mono, 24 oder 48 kHz, 80–96 kbit/s. Keine Sprachdatei darf Musik oder geschützte Samples enthalten.
4. Erst eine vollständige, geprüfte DE/EN-Satzgruppe ersetzen. Untertitel müssen inhaltlich passen. Intro-Dateinamen und Dauergrenzen oben beachten; SHA-/Dateigrößen-, Asset-, Paket- und Audiotests erneut ausführen. Für Kontextzeilen eine eigene feste Kennung-zu-Datei-Zuordnung ergänzen; keine freie Textübertragung an einen Sprachdienst und kein Browser-TTS-Fallback.
5. Provenienz in `assets/narration/README.md` mit tatsächlichen Credits und erlaubter Lizenz aktualisieren. Die bisherige Kennzeichnung `synthetic:true` in `ninja-narration.js` nur dann für die tatsächlich ersetzten Dateien ändern. Bei einem gemischten Bestand Herkunft pro Datei ausweisen; niemals alle Stimmen pauschal als menschlich markieren. Den alten Synthese-Generator nicht versehentlich über menschliche Aufnahmen laufen lassen.
6. Im echten Spiel prüfen: Standard stumm/ohne automatische Sprachausgabe, Opt-in funktioniert, Mute und Effekte-Lautstärke greifen, kein Überlappen, Abbruch beim Tabwechsel/Sprachwechsel/Pause/Zeitsperre, Offline-Wiedergabe, fehlende Datei und abgelehntes Autoplay. Untertitel und Bedienung funktionieren in jedem dieser Fälle weiter. Bei reduzierten Animationen bleiben Texte und manuelles Weiter möglich.

Abnahme erst nach Hörtest mit der Zielgruppe; der heutige Stand enthält diese Aufnahme und diesen Hörtest nicht.
