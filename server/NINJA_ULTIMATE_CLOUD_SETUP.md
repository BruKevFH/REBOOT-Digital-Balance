# Notification Ninja Ultimate – Render + Neon online schalten

**Betriebsstand vom 27. November 2026:** Die Homepage ist unter **https://notification-ninja.onrender.com/** als Render Static Site veröffentlicht. Das Spiel liegt dort unter `play.html`. Die bestehende API `https://notification-ninja-accounts.onrender.com/api/v3` läuft weiterhin auf Render Free mit der bisherigen Neon-PostgreSQL-Datenbank. Die [öffentliche 3.13.3-Abnahme](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/46038801966) ist erfolgreich; der [Releasebericht](../notification-ninja/PATCH_3_13_3.md) trennt diese Prüfung vom [Zwei-Konten-/Neustartnachweis des unveränderten Backends vom 24. November](https://github.com/BruKevFH/REBOOT-Digital-Balance/actions/runs/45445114118).

Die folgenden Schritte beschreiben eine Einrichtung oder Wiederherstellung. Für die bestehende Installation werden weder eine neue Datenbank noch neue Konten benötigt. Den historischen Ranglistendienst `notification-ninja-ranking` erhalten; aktuelle verifizierte Konten-Ergebnisse kommen aus API v3.

## 0. Zugangsdaten schützen

Wenn Render- oder Neon-API-Schlüssel in einem Chat oder anderen Text gepostet wurden, **sofort im jeweiligen Dashboard widerrufen/rotieren**. Danach ausschließlich die neuen Werte in den sicheren Einstellungen des Anbieters verwenden. Niemals in GitHub-Dateien, Tickets, Screenshots oder Browser-JavaScript speichern.

**Wichtig:** `RENDER_API_KEY` und `NEON_API_KEY` sind Verwaltungs-API-Schlüssel. Die Browseranwendung benötigt **keinen** davon. Das Render-Backend benötigt stattdessen eine geheime `DATABASE_URL` mit einer gültigen PostgreSQL-Verbindungsadresse aus Neon.

## 1. Neon vorbereiten

1. Im Neon-Dashboard ein PostgreSQL-Projekt und einen passenden Free-Tarif auswählen oder ein bestehendes Projekt weiterverwenden.
2. Die tatsächliche **PostgreSQL connection string** aus Neon kopieren (nicht den Neon-API-Schlüssel). Die Adresse beginnt typischerweise mit `postgresql://`; Benutzer, Passwort und Host sind geheim.
3. Vor einer produktiven Migration einen geeigneten Wiederherstellungspunkt/Backup einrichten. Bestehende SQLite-Konten werden **nicht** automatisch nach Neon übertragen.

## 2. Separaten Render-Accountdienst bereitstellen

1. In Render das bestehende GitHub-Repository `BruKevFH/REBOOT-Digital-Balance` und die vorhandene `render.yaml` verwenden.
2. Den bereits definierten separaten Webdienst **`notification-ninja-accounts`** auswählen. Den historischen Dienst `notification-ninja-ranking` nicht löschen oder überschreiben.
3. Prüfen, ob der tatsächliche Tarif **free** ist. Keine kostenpflichtige Disk hinzufügen.
4. Beim Accountdienst in **Environment** die geheime Variable `DATABASE_URL` auf die Neon-Verbindungsadresse setzen. Niemals die Provider-API-Schlüssel dort als Datenbankadresse einsetzen.
5. Bereits im Blueprint vorgesehene Werte: `NODE_ENV=production`, `TRUST_PROXY=1`, `REQUIRE_HTTPS=1`, `ALLOWED_ORIGINS=https://brukevfh.github.io`, `HOST=0.0.0.0`, `PORT=8083`.
6. Deploy starten und **die tatsächlich zugewiesene HTTPS-Adresse** des neuen Accountdiensts kopieren. Automatische Account-Deployments sind im Blueprint zunächst aus.

## 3. Read-only Live-Preflight ausführen

Lokal mit Node.js >=24 im Repository:

```sh
npm ci
npm run verify:ninja:deployment -- https://DEIN-TATSAECHLICHER-ACCOUNTDIENST.onrender.com
```

Den Platzhalter durch die **wirklich angezeigte** Render-Adresse ersetzen, nicht unverändert eingeben.

Die Prüfung führt ausschließlich lesende Anfragen aus und verifiziert:
- `/api/v3/health`: v3, PostgreSQL, persistenter Speicher und passendes Open-Run-Regelwerk
- GitHub-Pages-CORS
- Vom Backend gemeldete Account-Konfiguration
- Echte v3-Ranglisten-API (ohne Einträge zu erfinden)
- CORS-Preflight für die Registrierung

Bei einem Fehler ist die öffentliche Freischaltung **nicht zulässig**. **Ein grüner Preflight ist notwendig, aber allein noch kein vollständiger Persistenz- oder Gameplay-Test.** Der Check erstellt keine Testaccounts und verändert keine Daten.

## 4. Persistenz und zwei Benutzer wirklich testen

Auf der eigenen HTTPS-Adresse des **Accountdienstes** (`/notification-ninja/home.html`) zwei eindeutig bezeichnete temporäre Konten anlegen:

1. Beide anmelden; Profil, Münzen, XP, Inventar und Spielstand über Neuladen prüfen.
2. Unterschiedliche reguläre Konten-Open-Runs bis zum letzten Herz absolvieren. Nach erfolgreicher Serverprüfung wird ein geeigneter neuer Bestwert automatisch veröffentlicht; ein bewusster Abbruch bleibt ungewertet. Von einem zweiten Gerät/privaten Browser aus die gemeinsame v3-Rangliste kontrollieren. Admin-Testkonten sind vom Wettbewerb ausgeschlossen.
3. Render-Dienst neu starten. Beide Konten neu anmelden und kontrollieren, dass die Spielstände und Ranglisteneinträge aus Neon erhalten geblieben sind.
4. Konten und eventuelle Testeinträge ordentlich löschen; darauf achten, dass die gelöschten Spieler aus der Rangliste verschwinden.

Erst danach die öffentliche Freischaltung vornehmen.

## 5. GitHub Pages einschalten

Datei `notification-ninja/accounts-config.json` ändern. **Nur** die verifizierte Adresse des **Accountdienstes** einsetzen:

```json
{
  "enabled": true,
  "apiVersion": 3,
  "endpoint": "https://DEIN-TATSAECHLICHER-ACCOUNTDIENST.onrender.com/api/v3"
}
```

Die Adresse ist öffentlich und enthält **keine** Zugangsdaten. Vorher `enabled:false` beibehalten.

```sh
npm run build:ninja
npm run test:ninja
git add notification-ninja/accounts-config.json
git commit -m "Enable verified Notification Ninja accounts"
git push origin main
```

Danach GitHub Actions/Pages-Deployment abwarten und die Anmeldung von `https://brukevfh.github.io/REBOOT-Digital-Balance/notification-ninja/home.html` gegen Render + Neon nochmals prüfen.

## 6. Statischen öffentlichen Einstieg bereitstellen

Die aktuelle Website ist bereits eingerichtet: `notification-ninja`, Dienst `srv-dc4rbhff3r2c73cfgje0`. Automatische Deployments sind deaktiviert. Die folgende Konfiguration dient der reproduzierbaren Wiederherstellung, nicht dem Anlegen einer zweiten Website.

- Typ: **Static Site**, Repository und Branch wie beim bestehenden Projekt; kein Web-Service-Compute und keine kostenpflichtige Disk.
- Node-Version: **24**.
- Build: `npm ci --ignore-scripts && npm run build:ninja:site`.
- Publish-Verzeichnis: `dist/notification-ninja-site`.
- Homepage: physische `index.html`, Spiel: `play.html`; `home.html` bleibt Homepage-Alias. Keine Rewrite-Regeln nötig.
- Die bestehende API-Konfiguration wird unverändert mitkopiert; niemals den statischen Host als `/api/v3`-Endpoint einsetzen.
- Für den API-Dienst ist die tatsächliche zusätzliche Website-Origin in `ALLOWED_ORIGINS` einzutragen. Aktuell: `https://brukevfh.github.io,https://notification-ninja.onrender.com`. Nur diesen Schlüssel ergänzen; keine vollständige Umgebungsvariablenliste durch eine Teilliste ersetzen.
- Entry-HTML, JavaScript, JSON und Service Worker mit `Cache-Control: no-cache` ausliefern. Die Website nutzt lokale Assets und eine CSP mit Verbindungen nur zur bestehenden Konten-API und historischen Ranglisten-API. Keine `Cross-Origin-Opener-Policy: same-origin` setzen: Der bestätigte Gastimport verwendet ein eigenes Popup.

`site-build.json` trägt die veröffentlichte Git-Revision und eine öffentliche Dateiliste. Nach einem bewussten Deploy verifiziert die [Live-Smoke-Workflow-Datei](../.github/workflows/notification-ninja-live-smoke.yml) den erwarteten Backend-Quellstand, PostgreSQL, beide Frontend-Origins, alle 74 Dateien per SHA-256 sowie native Homepage-/Gastnavigation. Diese Prüfung ist lesend und legt keine Produktiv-Testkonten an.

Der statische Einstieg schläft nicht wie ein Render-Free-Node-Dienst. Die Anmeldung verbindet sich innerhalb des Spiels mit der separaten API und kann auf deren Kaltstart warten. Die bisherige API-Webadresse kann weiterhin die Render-Aufwachseite zeigen; als öffentlichen Link die neue statische Homepage verwenden.

## 7. Betriebsgrenzen

- Kein Render- oder Neon-Projekt wird durch diese Anleitung automatisch erstellt.
- Keine produktive Cloud-Verbindung gilt ohne reale HTTP- und Persistenztests als nachgewiesen.
- **Neon-API-Key allein reicht nicht:** Für die laufende Anwendung ist die **Neon-PostgreSQL-`DATABASE_URL`** erforderlich.
- Im Free-Tarif können Render-Kaltstarts, Pausen oder Kontingentgrenzen auftreten.
- Vor einer öffentlichen Registrierung müssen korrekte Betreiber-, Kontakt- und Datenschutzinformationen hinterlegt sein.
