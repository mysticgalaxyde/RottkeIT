# Einrichtung Rottke IT (Vorschau)
1. D1-Datenbank rottkeit-db erstellen. Die SQL-Anweisungen aus schema.sql in der D1-Konsole ausführen.
2. Datenbank-ID in wrangler.jsonc als d1_databases: [{ "binding":"DB", "database_name":"rottkeit-db", "database_id":"..." }] eintragen, damit Deployments die Bindung reproduzierbar halten.
3. Cloudflare Zero Trust Access: eine Self-hosted-Anwendung für it.rottke-media.com/admin und /admin/* (einschließlich API) erstellen. Nur eigene E-Mail zulassen, keine Bypass-Regel. ACCESS_TEAM_DOMAIN (ohne https://), ACCESS_AUD und ADMIN_EMAIL im Worker setzen. Der Worker prüft Signatur, Aussteller, Audience, Ablauf und E-Mail selbst. /admin/ öffnen. Die Werte niemals als öffentliche Zugangsdaten veröffentlichen, keine Tokens in GitHub.
4. Turnstile-Widget nur für it.rottke-media.com anlegen; TURNSTILE_SITE_KEY als Variable und TURNSTILE_SECRET als Secret setzen.
5. Impressum, Datenschutzseite /datenschutz, Preise und Kontakte fertigstellen. Auftragsablauf, Löschfristen, Auftragsverarbeitung, Rechte und Spam-Schutz prüfen. Testanfragen mit erfundenen Daten nur in kontrollierter Umgebung verwenden.
6. Erst nach allen Tests BOOKING_ENABLED als Textvariable true setzen. Ohne DB und alle genannten Variablen bleibt der öffentliche Endpunkt geschlossen. Statusänderungen senden keine automatische Nachricht.
Build-Befehl unverändert: mkdir -p public && cp index.html public/ && if [ -f logo.png ]; then cp logo.png public/; fi
Deploy: npx wrangler deploy
