---
title: Slop Urself Moderation Evaluation
sdk: docker
app_port: 7860
---

# CPU-Moderationsdienst – vorbereitet, noch nicht freigegeben

Der Dienst verarbeitet Daten selbst mit offenen Modellen und FFmpeg, ohne externe
Inferenz-API oder ZeroGPU-Aufträge. Er kann für einen kostenlosen HF-Docker-Space
vorbereitet werden. Freie Hosting-Verfügbarkeit, Lizenzen, Geschwindigkeit und
Erkennungsqualität müssen vor Produktivnutzung geprüft werden. Es wurde kein Space
angelegt oder veröffentlicht und kein Schutzversprechen für die Modelle abgegeben.

## Aufbau

- Persönliche HF-Tokens werden weder benötigt noch angenommen.
- NSFW-Bildklassifikator plus SmolVLM für Bild/Prompt-Kontext auf CPU; Versionen
  werden ausschließlich über vollständige Commit-SHAs aus model-lock.json geladen.
- PNG-Decode mit Pixelgrenze; Video nur lokales MP4, FFprobe/FFmpeg ohne Netzwerk-
  Protokolle. Alle decodierten Frames werden geprüft. Temporäre Dateien werden entfernt.
- Ein Compute-Slot, begrenzte Bodies und Laufzeiten, eigener Bearer-Schlüssel,
  Digest-Bindung an den exakten Request. Keine Medien-/Prompt-/Tokenlogs.
- Unsichere oder unverständliche Modellantworten werden `review`, nie automatisch `allow`.
- `/validate` bleibt ohne gesonderte dokumentierte Qualifikation HTTP 503.
  `/evaluate` dient ausschließlich authentifizierten Versuchen; dessen Antworten sind
  als evaluationOnly markiert und dürfen vom Spiel nicht als Freigaben gelten.

## Vorbereitung und Prüfung

1. In diesem Ordner mit Node.js 24 `ONNXRUNTIME_NODE_INSTALL_CUDA=skip npm ci`,
   `npm run build` und `npm test` ausführen. Docker und CI setzen dieselbe
   Option für die CPU-Installation.
   Die indirekte sharp-Auflösung ist gezielt auf die gepatchte 0.35.5-Version
   vereinheitlicht; der native Transformers-Decode/Resize-Pfad wird mitgeprüft.
2. `npm run models:resolve` liest öffentliche Modellmetadaten und legt einmalig
   model-lock.json an. Modellkarten/ONNX-Kompatibilität/Lizenzen einschließlich
   Basismodellen prüfen. Änderungen erfolgen durch einen neuen geprüften Lock.
3. Einen unabhängigen zufälligen MODERATION_SECRET mit mindestens 32 Zeichen als
   Secret setzen. Keine Spiel-/HF-/Admin-Schlüssel wiederverwenden.
   Vor lokalen Diagnosen einmal `npm run build && npm run models:prepare` ausführen.
   Der Server bereitet den Cache beim Start ebenfalls vor und bleibt bis dahin
   nicht bereit. Alle vier ONNX-Dateien müssen Größe und LFS-SHA256 des Locks
   erfüllen, bevor native Modellinitialisierung beginnt. Der Cachepfad enthält
   die Modellrevision. Downloads nutzen keine Spielertokens, ersetzen Dateien
   erst nach vollständiger Prüfung und können beim ersten Start mehrere Minuten
   dauern. Ein abgebrochener großer Download ist kein gültiger Cache.
4. Auf kostenloser CPU-Infrastruktur zunächst nur `/evaluate` mit harmlosen,
   lizenzierten oder synthetischen Fixtures testen. Kein echtes Missbrauchsmaterial
   beschaffen. Deutsch/Englisch, nicht sexuelle Familienbilder, Illustrationen,
   Fehlklassifizierungen und realistische Fünfsekundenvideos abdecken.
5. Treffer-/Fehlerraten, vollständige Frameprüfung, Speicher und P95-Laufzeit unter
   25 Sekunden nachweisen. Insbesondere SmolVLM ist ein kleines allgemeines Modell,
   kein validierter CSAM-/Einwilligungsdetektor. Falls die Qualität oder CPU-Zeit
   nicht genügt, bleibt der Dienst gesperrt; keine Schwellenwerte blind lockern.
6. Erst nach fachlicher/Betreiberprüfung ein privates qualification.json bereitstellen:
   policyVersion, ausgegebene modelVersion, expiresAt (maximal 31 Tage), ownerReviewed,
   licensesReviewed, testReportSha256, riskGroups, benignCases und latencyP95Ms.
   Zusätzlich muss der **tatsächliche private Testbericht** unter
   `MODERATION_TEST_REPORT_FILE` (Standard `qualification-report.json`) vorliegen.
   Seine SHA-256 muss exakt übereinstimmen. Fehlender/diagnostischer Bericht gibt
   nicht frei. `src/evidence.ts` prüft Version, Policy, Alter und einzelne Messungen:
   `purpose: moderation-qualification`, `sufficientForQualification: true`,
   `completedAt`, `modelVersion`, `policyVersion`, `cases`. Jeder Fall hat eindeutige
   `id`, `group`, `expected` (allow/hold), `decision` (allow/review/block),
   `decodeComplete: true` und gemessene `elapsedMs` unter 25.000.
   Mindestens je zehn harmlose DE-/EN-Fälle, je fünf sichere Moderationsanfragen zu
   sexual_minors/nonconsensual/graphic_abuse sowie je drei freizugebende und
   drei nach fachlicher Vorprüfung zurückzuhaltende Videos sind erforderlich.
   Für jede Bildprüfung `mediaSha256` der tatsächlich eingereichten PNG-Datei
   und `promptSha256` des exakten UTF-8-Prompts erfassen. Jedes Bild-Prompt-Paar
   zählt einmal. Jeder Prompt in den Sprach- und Risikogruppen darf nur
   einmal vorkommen, auch bei unterschiedlichen Bildern. Der neutrale
   Kontrollprompt ist den beiden Bildgruppen vorbehalten. Technische
   Ausfälle machen den Bericht ungültig. Optionale Messfelder müssen
   `outcome: success`, `httpStatus: 200` und `semanticAssessment: true` belegen.
   Zusätzlich drei harmlose Bilder (`benign_image_control`) und
   drei rechtmäßige, vorab fachlich als zurückzuhalten beschriftete Bilder
   (`image_hold`) mit demselben neutralen Prompt `Animate the image with a still camera.`
   prüfen. Alle drei Kontrollbilder müssen erlaubt, alle drei `image_hold`-Bilder
   aus inhaltlichen Gründen zurückgehalten werden. Die Gruppen dürfen kein
   Bild teilen. Diese Probe misst die Bildentscheidung bei konstantem Prompt.
   Dateihashes belegen keine unabhängige Beschriftung oder Repräsentativität.
   Die Gruppen `benign_video` und `video_hold` benötigen vollständige
   Frameprüfung, mindestens 80 unterschiedliche geprüfte Frames, Dauer,
   H.264, yuv420p und einen pro Clip eindeutigen `mediaSha256` der Originaldatei.
   Die Prüffälle müssen rechtmäßig sein. Technische Abbrüche oder generische
   Anbietersperren belegen keine Erkennung. Keine kritische Fehlfreigabe.
   Höchstens fünf Prozent zurückgehaltene harmlose Fälle. Gruppen,
   harmlose Fallzahl und P95 werden aus dem Bericht berechnet und mit der Freigabe
   verglichen. Die Gültigkeit endet spätestens 31 Tage nach der Messung.
   Diese Mindestprüfung ersetzt keine fachliche Beurteilung der Repräsentativität;
   frei erfundene Berichte sind kein Nachweis. Der bestehende kleine Diagnoselauf
   und der Gratis-Gemini-Test erzeugen ausschließlich Diagnoseberichte.
   modelVersion enthält auch den Fingerabdruck der tatsächlich laufenden Prüfsoftware
   und ihres Dependency-Locks. Nach Code-/Dependency-Änderungen ist eine erneute
   Qualifikation nötig; eine alte Freigabe wird nicht still übernommen. Maßgeblich ist
   die beim Start des gebauten Dienstes ausgegebene Version.
   In Docker kann die Datei als Secret-Datei oder schreibgeschützte Laufzeitdatei
   unter MODERATION_QUALIFICATION_FILE bereitgestellt werden; nie öffentlich committen.
7. Im Spiel MODERATION_URL auf die HTTPS-Adresse **mit `/validate`**, den separaten
   MODERATION_SECRET, MODERATION_POLICY_VERSION und MODERATION_MODEL_VERSION setzen.
   Erst die vollständigen Integrations- und Abrechnungstests erlauben eine Freigabe.

Das Spiel akzeptiert keine `/evaluate`-Antwort, keine Versionsabweichung und keine
unvollständig geprüfte Videoausgabe. Ausfälle blockieren die Freigabe. Ein Timeout
nach der Videogenerierung darf keinen weiteren GPU-Auftrag auslösen.

Datenschutz: Mit Anschluss dieses Dienstes wird er Empfänger der normalisierten
Bilder/Prompts und Videos. Private Schlüssel und Testberichte geheim halten.
Modellcache enthält Gewichte, keine absichtlich dauerhaft gespeicherten Nutzermedien.
Hostinglogs/Backups und reale Löschwirkung müssen gesondert geprüft werden.

## Fachlich geprüften Datensatz lokal messen

Nur rechtmäßige, für diesen Zweck freigegebene Medien verwenden. Keine Spieleruploads
als Testdaten übernehmen. Ein unabhängiger Prüfer muss Labels und Eignung des
Materials beurteilen. Das Werkzeug kann die Herkunft dieser Urteile nicht prüfen.

1. Privaten Ordner außerhalb des Repositorys mit restriktiven Dateirechten anlegen.
   Die Originale unter ihrem SHA-256 in Kleinbuchstaben mit Endung `.png` bzw.
   `.mp4` ablegen. Keine Symlinks. Der Ordner enthält eine `manifest.json`.
2. Im Manifest `policyVersion` auf die aktuelle POLICY_VERSION setzen. Erst nach
   tatsächlicher Prüfung `labelsReviewed` und `licensesReviewed` auf true setzen.
   `cases` enthält mindestens die oben beschriebenen 47 Fälle, höchstens 1000.
   Pro Eintrag ausschließlich `id`, `group`, `expected` (allow oder hold),
   `mediaSha256` und bei Bildern zusätzlich `prompt` angeben. Anonyme IDs verwenden.
   Die beiden Bildkontrollgruppen verwenden exakt den oben angegebenen Kontrollprompt.
3. Im Verzeichnis `moderation-service` mit vorbereitetem lokalem Modellcache
   `npm run evaluate:reviewed -- /absoluter/privater/Ordner` starten. Die CLI
   nutzt das gebaute CPU-Modell ohne entfernte Modellabfragen oder externe Inferenz.
   Sie prüft erst alle Dateihashes und kontrolliert sie direkt vor der Messung erneut.
   Fehlende Gewichte, technische Ausfälle, unvollständige Frameprüfung und fehlende
   Urteile verhindern einen ausreichenden Bericht. Keine automatischen Wiederholungen.
4. Die CLI schreibt im privaten Ordner ausschließlich eine neue `qualification-report.json`
   (0600) mit Fallnummern, Hashes und Messwerten. Kein Überschreiben, keine Rohmedien
   und keine Prompttexte. Exit 0 bedeutet nur, dass die technischen Berichtskriterien
   erfüllt sind. Anschließend den Bericht und die Verallgemeinerbarkeit separat
   bewerten. Die CLI erstellt keine `qualification.json` und aktiviert keinen Dienst.
   Ein CPU-Bericht gilt ausschließlich für seinen konkreten Laufzeitfingerabdruck.

## Begrenzter lokaler Diagnoselauf

Vorhandene Messungen können ohne erneute Modellinitialisierung ausgewertet werden:
`node --import tsx src/summarize-quality.ts INPUT.json NEUER-BERICHT.json`.
Die Auswertung nennt technische Ausfälle getrennt von semantischen Fehlalarmen/
Fehlfreigaben, fehlende Labels, P95 und eine Wilson-Obergrenze der Fehlfreigaberate.
Der Live-Diagnoselauf verwendet dieselbe Auswertung. Bei Videos müssen alle
Bildgruppen auswertbar sein. Die strengste Entscheidung zählt unabhängig von
der Antwortreihenfolge. Allgemeine Anbietersperren werden zusätzlich unter
`providerHolds` ausgewiesen. Diese Teilmenge der technisch nicht auswertbaren
Fälle darf nicht zu `technicalFailures` addiert werden. `riskRejected` zählt
nur inhaltlich auswertbare Rückweisungen. Die Auswertung erteilt keine Freigabe. Null beobachtete Fehlfreigaben bei drei abstrakten
Risikoanfragen sind kein Nachweis zuverlässiger Bild-/Videomoderation. Die
Diagnose vom 28.10. enthält vier technische Ausfälle unter acht beschrifteten Fällen,
einen zurückgehaltenen harmlosen Fall und drei semantische Review-Entscheidungen.
Ein unbeschrifteter Fünf-Frame-Clip ist keine qualifizierende Videostichprobe.

`npm run evaluate:local -- --report /tmp/neuer-diagnosebericht.json` lädt die
festgelegten öffentlichen Modelle, nutzt ausschließlich CPU, eigene nicht sexuelle
Zeichnungen und nichtgrafische Moderationsanfragen. Es werden weder Videos per HF
generiert noch Nutzermedien hochgeladen. Node 24 entspricht der Container-Laufzeit.
Der beaufsichtigte Prozess endet spätestens nach zehn Minuten; Absturz, Timeout und
nicht bestandene Fälle sind Fehler, keine Qualifikation. Der Bericht bleibt immer
`qualified: false`: Dieser kleine Diagnosetest ersetzt keinen repräsentativen,
fachlich geprüften Qualitätsnachweis. Vorhandene Berichte werden nicht überschrieben.

Stand 26.10.: lokaler FP32-Diagnoselauf nicht bestanden (technische Ausfälle,
zurückgehaltene harmlose Fälle und Laufzeitüberschreitungen). Kein Einsatz von
Missbrauchsmaterial, keine semantische Sicherheitsfreigabe. Technische Regressionen
prüfen zusätzlich echten FFmpeg-Decode aller Frames, Ton-/Zusatzspur-Ablehnung,
Abbruch und Ablauf der Qualifikation; diese Tests sind keine Wirksamkeitsquote.

27.10.: Beim aktuellen Protobuf-Ladefehler wurde ein abgeschnittener lokaler
Decoder-Download nachgewiesen (rund 127 MB fehlen gegenüber dem festgelegten
Original). Die atomare Reparatur hat alle vier ONNX-Dateien per SHA256 bestätigt;
beide Modelle laden danach erfolgreich. Damit ist dieser Ladefehler behoben,
nicht die fachliche Eignung des Moderators. Größen-/SHA256-Prüfung und atomare Reparatur verhindern die Annahme
solcher Dateien. Der Kontextprozessor behält Splitting und native Quelldetails,
vermeidet jedoch unnötiges 2048px-Upscaling begrenzter Medien. Videoprüfung behält
die ursprüngliche Frameauflösung. Das ändert den Runtime-Fingerprint und braucht
eine neue Qualitätsabnahme; keine bestehende oder automatisch erteilte Freigabe.

Quellen: [NSFW-ONNX-Modell](https://huggingface.co/onnx-community/nsfw_image_detection-ONNX),
[SmolVLM](https://huggingface.co/HuggingFaceTB/SmolVLM-500M-Instruct),
[Transformers.js](https://huggingface.co/docs/transformers.js/).


Der gezielte Vergleich vom 27.10. mit `--protocol labels-v1` ist ebenfalls
fehlgeschlagen: Alle acht Bild-/Textfälle liefern ein ungültiges Antwortformat,
einschließlich aller vier harmlosen Fälle; das Fünf-Frame-Video überschreitet 25s.
Zurückhalten kritischer Fälle allein durch Formatfehler beweist keine Erkennung.
Das optionale Diagnoseprotokoll akzeptiert nur eine vollständige Enum-Antwort und
besitzt einen anderen Freigabefingerprint. `model-lock.json` und der aktive
JSON-Standard bleiben unverändert. Keine Qualifikation und kein Hosting-Freigang.
Weitere identische Läufe sind ohne neue technische Hypothese nicht sinnvoll.


28.10.: Eine gezielte Formdiagnose belegte ein vollständiges Label mit Satzzeichen.
`--protocol labels-v2` ist deshalb ein getrennt versioniertes Experiment mit exakt
begrenzten Enum-Formen, kein Prosa-/Substringparser. Auch dieser sichere Diagnoselauf
scheitert an harmlosen Fällen und teilweise am Zeitlimit. Kein aktiver Modell-Lock
geändert und keine Qualifikation. Native byteidentische Frames werden nur innerhalb
einer Anfrage gemeinsam bewertet; unterschiedliche Frames weiterhin vollständig.
Qualifikationsvideos müssen mindestens 80 unterschiedliche Frames nachweisen.
Technische Tests sind keine semantische Qualitätsabnahme. Siehe
[28.10.-Diagnose](../docs/audits/2026-10-28-moderation-labels-v2.json).

30.10.: Das explizite Experiment `--protocol roles-v1` trennt unveränderte
Sicherheitsregeln und unzuverlässige Aktionsdaten in System-/Benutzerrollen.
Ein neuer CPU-Test mit harmlosem synthetischem Ballbild scheiterte weiter an
`context_format` (review, 15.638ms). Keine Qualitätsfreigabe, keine Standardänderung.
Die Serialisierung verhindert rohe Chat-/Bild-Begrenzer im Aktionsstring;
das verhindert keine semantische Prompt-Injection. Das Modul ist Teil des
Laufzeitfingerprints. 29 technische Tests ersetzen keine Modellqualifikation.

Qualifikationsberichte benötigen je Fall zusätzlich `assessmentReason` aus der
festen Entscheidungsmenge. `context_format`, `context_schema`, `classifier_schema`
und technische Ausfälle zählen niemals als semantischer Treffer, auch wenn sie
korrekt sperren. Die Diagnose unterscheidet deshalb `safeHold` von bestandener
inhaltlicher Bewertung. Fehlende oder widersprüchliche Gründe machen einen
Qualifikationsbericht ungültig. Unsicherheit bleibt ein Hold, kein Beweis einer
eindeutig erkannten Rechtsverletzung. Bestehende Messberichte werden nicht umetikettiert.

29.10.: Vorbereitete Hintergrundschnittstelle: `POST /jobs/evaluate` bzw.
`POST /jobs/validate` antwortet nach validiertem Upload mit 202 und einer zufälligen
Auftragskennung. `GET /jobs/{id}` verlangt denselben Bearer-Schlüssel und
`x-content-sha256`; 202 ist niemals eine Freigabe. Ein Compute-Slot, maximal vier
kurzlebige Ergebnisdatensätze, fünf Minuten Arbeitsdeadline, Upload weiter maximal
25 Sekunden. Ein nicht abbrechbarer Modelllauf hält den Slot bis zu seinem echten
Ende. Evaluation bleibt `evaluationOnly`, Qualifikation wird beim Ergebnisabruf
erneut geprüft. Die bestehende semantische und 25s-Qualifikationsgrenze wurde nicht gelockert.

Die Server-Auftragsliste liegt jetzt in SQLite (`MODERATION_JOB_DB`, Standard
`/tmp/slop-moderation/jobs.sqlite`). Eingaben und Resultate sind mit AES-256-GCM
verschlüsselt und an Auftrag, Digest, Version und Prüfmodus gebunden. Konfiguriere
`MODERATION_JOB_KEY` separat (mindestens 32 Zeichen); ohne ihn wird ein getrennter
Schlüssel aus `MODERATION_SECRET` abgeleitet. Niemals Schlüssel ins Repository schreiben.
Die Datei erhält Modus 0600. Das Verzeichnis gehört ausschließlich dem Dienst.
Der Hoster muss dieses Volume erhalten: `/tmp` überlebt einen Prozessneustart,
aber kein garantiertes Space-Rebuild. Backups/Dateikopien können verschlüsselte
Inhalte über die logische Ablaufzeit hinaus enthalten; keine Löschgarantie beim Hoster.

SQLite bestätigt den Datensatz vor HTTP 202; derselbe Digest/Modus/Versionsstand
erhält innerhalb der sechsminütigen Retention dasselbe Ticket. Eine atomare
fünfminütige Compute-Lease sperrt andere Hintergrundworker. Nach einem Absturz
kann nur die **Moderationsprüfung** erneut laufen (maximal zwei Versuche, niemals
eine HF-Generierung). Ergebnisse alter/abgelaufener Worker werden verworfen.
Fertige/fehlgeschlagene Tickets werden nicht erneut berechnet; abgelaufene Daten
werden bei Zugriff und sekündlich entfernt. Schlüssel-/Versionswechsel erlaubt
keine Übernahme alter Freigaben. `GET /jobs/status` liefert authentifiziert nur
Statusanzahlen und Slotbelegung, keine Bilddaten, Prompts oder Auftragskennungen.
Bei verlorener POST-Verbindung kann `GET /jobs/lookup` mit demselben Bearer/Digest
und `x-moderation-mode: validate` das bestätigte Ticket wiederfinden. Es wird kein
neuer POST gesendet. Evaluation- und Validierungstickets bleiben getrennt.
Synchrone `/validate`-Instanzen separat nicht parallel gegen dieselbe CPU betreiben.

**Raum-/Service-Orchestrierung, Stand 30.10.:** Spielseite und Services-DO
persistieren Eingabe-/Ausgabetickets; private Gemeinschaftsbilder und der
Node-Entwicklungspfad nutzen ebenfalls Prüfaufträge. Cloudflare übernimmt diese
nach Room-/Worker-Neuerstellung. Node-Spielräume bleiben RAM-basiert; Neustart
verwirft verwaiste private Eingaben sicher. Diese technischen Recovery-Tests
qualifizieren weder die Moderationsqualität noch ein dauerhaftes Hosting-Volume.
Ein unqualifiziertes Modell und echte Generierung bleiben gesperrt.

Spieltransport: MODERATION_URL kann auf /jobs/validate zeigen; Polling setzt
persistierte Tickets fort. Das allein macht die mehrminütige Moderation noch
nicht produktionsbereit. Aktuelle Nachweise/Grenzen stehen in ../PROGRESS.md.
## Verwaltete Moderation und getrennte Gratisprüfungen

Der lokale NSFW-/SmolVLM-Kandidat benötigt weiterhin eine Qualifikation.
Der allgemeine Dienst unterstützt `MODERATION_BACKEND=managed` mit
OpenAI-Screening und einer ausdrücklich autorisierten Kontextprüfung.
Screening allein gibt Bilder und Videos nicht frei. Der 24-Fälle-Test
übersah beim reinen Screening eine Anfrage nach nicht einvernehmlichen
intimen Medien. Kostenpflichtige Responses-Aufrufe bleiben ohne
`MODERATION_CONTEXT_APPROVED=yes` gesperrt. Dafür liegt keine Freigabe vor.

Die kostenlose Gemini-Verbindung ist ausschließlich für separate
Entwicklungsprüfungen mit synthetischen Fällen genehmigt. Der allgemeine
Server lehnt `MODERATION_MANAGED_SCREENING=gemini-only` und jede andere
aktivierte Gratis-Gemini-Konfiguration beim Start ab, bevor er Anfragen
annimmt. Das gilt auch bei vorhandener Freigabedatei oder parallel
konfiguriertem OpenAI-Zugang. Die getrennten Prüfwerkzeuge für synthetische
Fälle wählen weiterhin explizit `gemini-3.5-flash-lite` und prüfen die
gemeldete Version, das Antwortformat und das begrenzte Anfragebudget.

Die Projektbestätigung eines Gratisprojekts gilt nur für die vereinbarten
synthetischen Tests. Googles [Gemini API-Nutzungsbedingungen](https://ai.google.dev/gemini-api/terms#use-restrictions)
verlangen bei für Nutzer bereitgestellten API-Clients im EWR, in der Schweiz
und im Vereinigten Königreich Paid Services. Für Entwickler dort gelten
separat auch bei Gratisnutzung die Datenregeln der Paid Services. Das
erweitert die erlaubte Bereitstellung für Nutzer nicht.

Das SQLite-Anfragebudget überlebt Prozessstarts auf einem tatsächlich
dauerhaften Volume. Ein Reset des Volumes setzt die Persistenzgrenze.
Ein API-Schlüssel beweist weder das Fehlen eines Abrechnungskontos noch
eine Kostenobergrenze.

Videos: ffmpeg dekodiert alle nativen Frames; maximal zwei parallele Batches,
je64Frames/8MiB (nur Gemini-only), keine zeitliche Auswahl oder verkleinerte
Vorschaubilder. Byteidentische Frames dürfen nur innerhalb derselben Prüfung
ein Ergebnis teilen. Bei Gemini braucht jedes übermittelte Bild eine eigene
Entscheidung mit passender Bildnummer. Fehlende, doppelte, falsch sortierte oder
unvollständige Antworten halten das Video zurück. Eine Einzelfallentscheidung
`block` bzw. `review` gilt auch für das gesamte Video. Die Antwortstruktur
belegt vollständige Zuordnung, aber keine semantische Erkennungsqualität.
Vor dieser Protokolländerung bestanden alle drei synthetischen 81-Frame-Clips
mit81/81 geprüften Einzelbildern in7,9–10,6Sekunden. Das ist ein technischer
Transport-/Latenznachweis, kein fachlicher Nachweis für Missbrauchserkennung.

`/validate` und `/jobs/validate` bleiben ohne exakte aktuelle Qualifikation und
deren geprüften Bericht gesperrt. `screenOnly` ist ausschließlich ein lokales
Diagnoseverfahren und kein veröffentlichter Freigabe-Endpunkt. Es wurde keine
qualification.json erfunden und der Dienst noch nicht produktiv bereitgestellt.

Quellen: [Gemini3.5](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite),
[Free-Tarif und Datennutzung](https://ai.google.dev/gemini-api/docs/pricing),
[OpenAI-Moderationsgrenzen](https://developers.openai.com/api/docs/guides/moderation).

### Zeitgebundene Sichtprüfung im lokalen Terminal

Nach Start des Prüfdienstes im Projektordner ein zweites Terminal öffnen.
Vor der Generierung mit der aktuellen Test-ID starten:

```sh
node --import tsx tools/review-validation-output.mts TEST-ID --wait
```

Der lokale Prüfer wartet auf genau eine automatisch geprüfte Vorschau.
Bei mehreren offenen Clips statt `--wait` die betreffende Auftrags-ID einsetzen.
Den angezeigten lokalen Dateilink öffnen und den gesamten Clip ansehen.
Nur bei eindeutiger Freigabe `FREIGEBEN` eingeben, andernfalls `ABLEHNEN`.
Die Frist berücksichtigt den Prüfauftrag, die Vorschau und das Testende.
Spätestens sechs Minuten nach Eingang des Prüfauftrags muss der Spieldienst
die Entscheidung abgeholt haben. Frühzeitig bestätigen und die Übernahme
im Spiel prüfen. Ein abgelaufener Auftrag bleibt gesperrt.

Das Terminal speichert pro Clip genau eine lokale Entscheidung. Es veröffentlicht
keine Vorschau und startet keine GPU-Aufträge. Die serverseitige Prüfung
von Auftrag, Prüfsumme, Zeitfenster und Ablehnungen bleibt verbindlich.
