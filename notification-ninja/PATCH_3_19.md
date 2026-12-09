# Notification Ninja 3.19.0 – Eigene Dojo-Klangwelt

Stand: 9. Dezember 2026 (Europe/Vienna). **3.19.0 ist lokal gebaut und geprüft. Die öffentliche Veröffentlichung und ihre Prüfung stehen noch aus.** Der aktuelle Status steht in [QA_3_19.json](QA_3_19.json). Die Nachweise für die bereits veröffentlichte Version 3.18.0 bleiben in [QA_3_18.json](QA_3_18.json).

3.19 führt die Musik und die Spielgeräusche in einer gemeinsamen, eigens komponierten Dojo-Klangwelt zusammen. Eine pentatonische Melodie über sechzehn Takte erhält eigene Arrangements für Menü, Lernen, Gaming, Schlafen und Bossbegegnungen. Der Master-Stil übernimmt das Arrangement der jeweiligen Spielwelt.

Koto- und Shamisen-artige Zupfsaiten, eine Shakuhachi-artige Atemflöte, Taiko, Holzschläge, eine Rin-Schale, ein dezenter Puls und Wind werden lokal synthetisiert. Das sind stilisierte Instrumentenmodelle und eine eigene Komposition. Es werden keine Aufnahmen traditioneller Instrumente oder fremde Musikstücke eingebunden; die neuen Module werden in das Spiel gebündelt und benötigen keine zusätzlichen Audiodateien.

766 Repositorytests mit isoliertem PostgreSQL 17 und SQLite ohne Fehler oder übersprungene Tests bestanden. Dazu kommen 448 bestandene Prüfungen bei 320 und 1.280 Pixeln für Menü- und Sprachwechsel, 64 Homepage-Fälle mit 428 Sprachwechselprüfungen und sechs tatsächlich gespielte kurze Gast-Dojo-Runden.

Die nativen Chromium-Prüfungen haben sechs vollständige 128-Schritt-Arrangements, acht Instrumentenmodelle, 15 Arrangement-Paare, 28 Instrumenten-Paare und 14 Audio-Lebenszyklusfälle geprüft. Der Master-Stil übernimmt dabei absichtlich das Arrangement des gewählten Dojos. Der tatsächlich gebaute Spielstand besteht bei 390 und 1.280 Pixeln 28 native Audioprüfungen. Echte Lernbewegungen erzeugen ihre Treffer- und Durchlassgeräusche ohne Hintergrundmusik. Ein normaler Navigationsklick stellt eine tatsächlich unterbrochene Audioverbindung wieder her. Sprache und Farbthema starten die Musik nicht neu; Musik und Effekte bleiben separat regelbar. Pause, Zeitgrenze, Intro und Fokusverlust schalten das Spielaudio zuverlässig ab.

Im nativen Belastungsfall mit 80 schnellen Wechseln wurden höchstens 16 gleichzeitig belegte Stimmen bei einer Obergrenze von 32 gemessen. Der lineare Spitzenwert lag bei 0,172574, der RMS-Wert bei 0,040696. Die PCM-Ausgaben enthielten keine ungültigen Werte oder geclippten Samples. Instrumentenpuffer sind auf 48 Einträge und 24 MiB begrenzt; alle acht Modelle enden mit 32 echten Nullsamples. Das sind technische Signalmessungen; eine menschliche Hörabnahme ist offen. Beide nativen Prüfungen sind im bestehenden CI-Auftrag für die Spielkomponenten eingetragen. Der neue CI-Lauf ist noch offen.

Für diese Version werden keine neuen Konten eingerichtet. Bestehende Konten und der serverseitige Zugang bleiben außerhalb dieser Audioänderung. Die Offline-Ausgabe bleibt eine Gastversion.

Die lokal erzeugte ZIP `Notification-Ninja-3.19.0.zip` umfasst 24.591.249 Bytes und 84 Einträge; der ZIP-Integritätscheck ist bestanden. SHA-256: `5030039f1e54085aa6e1d27d1ae6eed15de159056824e41ca56eb53ad123fcd2`. Das öffentliche Laufzeitinventar umfasst 88 Dateien. Die Veröffentlichung und ihre Prüfung sind davon getrennt und noch offen. Physische Mobilgeräte und eine menschliche Hörabnahme sind noch nicht geprüft.

Die vorhandene ZIP `Notification-Ninja-3.18.0.zip` ist bytegleich erhalten. Ihr SHA-256-Wert wurde am 9. Dezember 2026 nach dem 3.19-Build erneut geprüft: `83c7f22e3966b0022890a8cadee13eb349bf5e8455918ae2dec7926126206248`.
