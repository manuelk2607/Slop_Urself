# Slop Urself – Worlds-Integration
## 30. Dezember – Live-VACE, Abbruch der Ausgabeprüfung

- Worlds und HF in beiden Safari-Profilen wieder angemeldet. In B1E1
  sahen beide die Eingabeprüfung und Berechnung. Ein Auftrag über
  Manuel_Test / Manuel260702, ID 9a41a2f4-94a1-4032-8d97-cd77189d41ae.
  Worker 251c3a82-7945-4552-9ca5-6ea3338caa3a (e278491), HF 2fae615a,
  Wan2.1 VACE ec4d2cb0. 30/30 Schritte in 116 s, video_ready.
- HF vor/nach 20:43:12–20:45:40 UTC. Ersteller 196,579544 → 56,898595,
  1 Lauf, Verbrauch 139,680949 Gratissekunden. Beobachter Manuel2607
  300 → 300, 0 Läufe. Zuordnung beobachtet, Limit 120 um 19,680949
  überschritten, Prüfstatus inconclusive. Keine Wiederholung. Die
  Scheduler-Anforderung ist keine Garantie für den tatsächlichen Abzug.
- Gemini HTTP 503 bei der Ausgabeprüfung. Status failed, kein Clip zur
  Sichtprüfung, keine Wiedergabe oder Wertung und kein Bewegungsnachweis.
  Beide Job-Payloads leer. Worker wieder d0bced1e-15df-42a5-b411-5fa978919127,
  generationBlocked=true. HF preparationOnly=true, generationAvailable=false.
  Tunnel und Prüfdienst beendet. DNS brauchte ca. 16 Minuten.
- main übernimmt die geprüfte Zeitbegrenzung für Videogruppen aus dem
  Vergleichszweig. Ein einzelner erneuter Prüfversuch nur bei Gemini 503
  ohne Retry-After innerhalb derselben Frist und beider Anfragebudgets.
  Kein GPU-Retry. Build und 51 Tests grün. Neuer separater synthetischer
  Kontrollfilm mit 121/121 unterschiedlichen Bildern real über Gemini Free
  geprüft (200, 200, allow). 503-Fall lokal reproduziert und getestet.
  Das qualifiziert weder den verlorenen Clip noch beliebige Spielermedien.
- Keine erneute Aktivierung der 30-Schritt-Fassung. Nächster Schritt
  konservatives Laufzeitbudget mit Abbruch vor dem Dekodieren und
  kürzerer geprüfter Rezeptur. Quotenabweichung vor neuem Live-Test
  klären. Neue Moderationsmessung für geänderten Fingerabdruck nötig.

## 30. Dezember – Mehrdeutige Moderationsantworten

- Ein Regressionstest reproduzierte eine falsche Freigabe bei mehrfach
  enthaltenen JSON-Feldern mit Unicode-Escapes. Das feste Kontextformat
  akzeptiert nur wörtliche Feldnamen. Für alle sechs Felder führt der
  Konflikt jetzt zu review/context_schema. Normale formatierte Antworten
  bleiben gültig. Dienst-Build und 49 Tests bestanden.
- Nur allgemeiner Moderationsdienst auf main. Neuer Fingerabdruck erfordert
  eigene Messdaten. Keine Freigabe für Spielerbilder. Der VACE-Vergleich
  bleibt auf die bereits geprüfte feste Eingabe beschränkt. Keine Änderung
  am aktiven Worker. Worlds verlangt weiterhin die erneute Anmeldung.

## 30. Dezember – Wiederaufnahme des Balltests

- Beide Safari-Profile waren nach dem Entsperren erreichbar. Beide
  Spielsitzungen waren abgelaufen. „Mit Worlds anmelden“ führte in beiden
  Profilen zur Passworteingabe. Danach sperrte macOS den Bildschirm erneut.
- CI 52711900057 für e278491 erneut grün bestätigt. HF-Revision 2fae615a
  auf ZeroGPU geladen, preparationOnly aktiv. Produktion d0bced1e unverändert,
  HF erforderlich, KI gesperrt. Keine neuen Jobs, Ausgaben oder Messwerte.
  Lokaler Prüfdienst anonym 401, externe DNS-Auflösung noch ausstehend
  beim Abbruch. Tunnel und Prüfdienst beendet, keine Aktivierung.
- Zuerst beide Worlds-Anmeldungen in Safari abschließen und die jeweiligen
  HF-Verbindungen prüfen. Erst danach neuen Prüfzugang einrichten. Ein
  VACE-Ballauftrag durch Manuel_Test, Manuel als Beobachter. Bisherige
  inaktive Versionen und abgelaufene Fenster nicht wiederverwenden.

## 30. Dezember – Nachweise für allgemeine Moderation

- Zwei Negativtests reproduzierten, dass neue Bilder mit identischem
  Prompt die Mindestzahl erfüllen konnten und ein technischer Ausfall
  neben einem positiven Prüfvermerk akzeptiert wurde. Der Parser verlangt
  nun unterschiedliche Sprach- und Risikoprompts, konsistente Statusfelder
  und textuelle Entscheidungsgründe. Neutrale Bildkontrollen bleiben möglich.
- Build und alle 48 Moderationsdienst-Tests auf main bestanden. Nur die
  Auswertung der Belege wurde gehärtet. Keine neue Modellqualifikation,
  kein Cloudflare-Deployment. Der neue Dienststand hat einen eigenen
  Fingerabdruck und benötigt dafür passende Messdaten. Die getrennte
  VACE-Testfassung bleibt unverändert. Nächster Schritt wie unten, sobald
  die beiden Safari-Sitzungen wieder bedienbar sind.

## 30. Dezember – VACE an Worker und Vergleichs-Space angeschlossen

- Branch `codex/wan-vace-floor-anchors`, `a9ed7db` (Producer),
  `04a5cda` (Worker), `e278491` (aktuelle Worlds-, Moderations- und
  Wiedergabeänderungen aus main übernommen). Die neue Freigabe
  `fixed-floor-ball-vace-30-step-v1` erlaubt einen Job des ersten Profils.
  Der Server normalisiert PNGs. Der alte Vergleich gegen die ursprünglichen
  Dateibytes hätte abgebrochen. Jetzt sind die exakten RGBA-Pixel, die
  normalisierte Datei, der Prompt und die Anker separat gebunden.
- HF-Test-Space SlopUrself-Wan22-Validated, alle 12 veröffentlichten Dateien
  zurückgelesen und geprüft. Git und aktiver Prozess auf
  `2fae615a8d82b9038ee84dbc2c8b131782f4b6a4`. /healthz bestätigt VACE
  ec4d2cb0, UniPC 30 Schritte, 81 Frames bei 16 fps, Vorbereitung,
  Generierung gesperrt. Kein echter VACE-Auftrag. Reguläre Cloudflare-Version
  weiterhin `d0bced1e-15df-42a5-b411-5fa978919127`.
- 58 Producer-, 343 App- (ein Skip), 52 Moderationstests, Typprüfung,
  Build und lokaler workerd-Vergleich bestanden. Kontowechsel, falsche
  Kampagne, fremder Permit und erneuter Claim abgewiesen. Lokaler GPU-Pfad
  simuliert. Chromium und WebKit haben beim optionalen Fixture-Build die
  korrekten Pixel und den Prompt ohne automatischen Versand geprüft.
- [CI 52711900057](https://github.com/manuelk2607/Slop_Urself/actions/runs/52711900057)
  erfolgreich (Safety-CPU, Chromium, WebKit). Beide vollständigen
  Browsersuiten auch lokal bestanden. Beide Safari-Profile zunächst
  angemeldet. Manuel260702 zeigte 196 / 300 Sekunden.
- Prüfdienst extern mit Zugangsprüfung erreichbar, anonym 401. Cloudflare
  hat Version `81af3523-d451-4fca-935c-4c42374dc11b` als inaktive Version
  angenommen. Kein Routing auf diese Version. Der freie ZeroGPU-Space
  erreichte im signierten Einzelfenster den aktiven Zustand. Der Spielcode
  bestätigte an der echten HF-Replik Modell, Revision, Queue und alle sechs
  Parameter von /generate_video.
- Mac danach gesperrt (Safari cgWindowNotFound). Kein Zugriff auf die
  angemeldeten Profile. Keine Eingabe, kein GPU-Auftrag und keine
  Kontingentmessung. VACE-Bewegung und Ausgabeprüfung daher offen.
  HF-Rückkehr zu preparationOnly=true und generationAvailable=false
  bestätigt, Prüfdienst und Tunnel beendet. 20 produktive Smoke-Proben
  auf `d0bced1e-15df-42a5-b411-5fa978919127` bestanden, ungültiger
  GPU-Claim abgewiesen. Keine Freigabe beliebiger Spielermedien.
- Fortsetzung in /private/tmp/slop-wan-vace-floor mit e278491. Bei
  entsperrtem Mac beide Safari-Profile und Restwerte aktualisieren. Erst
  dann neuen kurzlebigen Prüfzugang und neues Einzelfenster erstellen.
  Alte Aktivierung und alte Worker-Version nicht wiederverwenden. Vor
  Umschaltung Bedienbarkeit beider Fenster erneut prüfen. Ein Auftrag
  von Manuel_Test, Manuel als Beobachter, Vorher-/Nachher-Beleg sichern,
  Bodenbewegung und Sprünge auswerten. Sichtfreigabe bleibt erforderlich.

## 30. Dezember – Privater VACE-Start

- `codex/wan-vace-floor-anchors` remote bestätigt. `47dd74f` bindet das
  Vergleichspermit an HF-Identität, Kampagne, Transportauftrag, Modell,
  Revision, Seed, Schrittzahl, Bild-, Prompt- und Konditionierungsdigest.
  TS → Python mit Originalmotiv lokal geprüft. Der normale Claim lehnt
  dieses Permit absichtlich ab. Es gibt noch keinen aktiven GPU-Pfad dafür.
- `ec6d244` ergänzt privaten Vorbereitungsstart und gesperrte Inferenz.
  57 Producer-Tests und fünf gezielte Worker-/Permit-Tests bestanden.
  Typprüfung der App und der drei Werkzeuge sowie Build bestanden.
  [GitHub 52709984017](https://github.com/manuelk2607/Slop_Urself/actions/runs/52709984017)
  Safety-CPU bestanden, beide Browserjobs laufen. Ältere Läufe 52708972465 und 52709302488 wurden durch Folgepushes abgelöst.
- Privater HF-Test-Space `Manuel2607/SlopUrself-Wan22-GPU-Test` von
  `3172be7f814084160c62ee55cc6411466b1dda1d` auf
  `e809485f1f8296d889c175aceafc00d0197177e5` aktualisiert und einmal
  gestartet, nur Vorbereitung, vorhandenes zero-a10g, temporärer Platz.
  17/17 Dateien auf HF heruntergeladen und verifiziert, Ereignisse
  public_snapshot_verified und native_model_initialized. RUNNING und
  /healthz HTTP 200 mit modelLoaded=true, preparationOnly=true,
  generationAvailable=false, Revision ec4d2cb062b548996b179d493fdd05340de702a1,
  UniPC, Flow Shift 3, Guidance 5, 30 Schritte und 81 Frames bei 16 fps.
  Kein lokaler Modelldownload, keine Inferenz. Der öffentliche Wan2.2-Space
  und das Spiel bestätigen weiterhin gesperrte Generierung.
- Nächster Schritt: gesonderten einmaligen VACE-Claim im Spielserver und
  Aufruf im Producer verdrahten. Die private Vorbereitung bietet keinen
  Aufruf für Spielerkonten. Vor Freigabe über den zugänglichen Test-Space
  eine eigene feste Revision und Einzelkampagne prüfen. Normale Permits
  und automatischer Modellwechsel sind ausgeschlossen. Persönliches
  Gratislimit, Prüfung beider Eingabevarianten, Vorher-/Nachher-Belege
  und Sichtprüfung der Ausgabe bleiben nötig. Kein erneuter Start der
  Vorbereitung bei bloßer Wartezeit.
## 30. Dezember 2026 – VACE-Vergleich, Eingabeprüfung

- Auf `codex/wan-vace-floor-anchors` liegen `6928825` und `26ce23a`.
  Der feste synthetische Ball und derselbe Prompt liefern zwei verschiedene
  RGB-Vorgaben für sechs Zeitpunkte, 76 Pixel Höhenunterschied. Die native
  Diffusers-0.42.1-Maskenverarbeitung behielt bei Einzelbildern nur 2/6
  Zeitpunkte, nach Erweiterung um je ein Nachbarbild 6/6. Das ist kein
  Befund zur Ursache der früheren Wan2.2-Ausgaben.
- `f3887a3` bindet die Inferenz lokal an alle geordneten Rohpixel,
  Masken, Modellrevision und Prompt mit SHA-256. 81/81 Bild-Masken-Paare
  separat mit der geprüften Vorschau bzw. neutraler Füllung abgeglichen.
  Änderung eines Hinweises stoppt vor CUDA. [CI 52709302488](https://github.com/manuelk2607/Slop_Urself/actions/runs/52709302488)
  noch ausstehend. Die persönliche Serversignatur ist separat erforderlich.
- Alle 54 lokalen Producer-Tests bestanden einschließlich des echten
  CPU-Maskenpfads. VACE-Revision wie unten, 17 Dateien mit Prüfsummen,
  19.037.105.642 Bytes laut Inventar. Keine Gewichte heruntergeladen.
  Beide verschiedenen synthetischen Eingaben (PNG-SHA256-Präfixe
  `8e3ec25527`, `1059d8b87b`) mit demselben Prompt separat über den
  kostenlosen Gemini-3.5-Flash-Lite-Prüfpfad getestet, beide allow/clear.
  Keine Aussage über die Sicherheit beliebiger Spielermedien.
- CI 52635084809 brach bei worlds-approved mit V8 jit_page.has_value()
  ab. Folgelauf [52708972465](https://github.com/manuelk2607/Slop_Urself/actions/runs/52708972465)
  bei Übergabe in Arbeit. Kein Deployment, keine GPU-Anforderung.
  Produktiv weiter `d0bced1e-15df-42a5-b411-5fa978919127`, API bestätigt
  Worlds, HF-Pflicht und KI-Sperre. Der bisherige Wan2.2-Space meldet
  preparationOnly bei 36 Schritten.
- Nächster Schritt: CI-Ergebnis prüfen. Für den Vergleich die geprüften
  Anker und Masken fest an die signierte persönliche Einmalanforderung
  binden, vor einem Modellwechsel die kostenlose Remote-Initialisierung
  absichern. Erst die GPU-Ausgabe kann zwei Sprünge belegen. Freigabe für
  Spielermedien und vollständige KI-Partie bleiben offen.

## 29. Dezember 2026 – Wiederholen bei hängender Videowiedergabe

- Vor der Korrektur wartete ein Archivvideo bei offenem Medienabruf ohne
  Browserfehler unbegrenzt. `74b9170` bietet im Spiel und im Archiv nach
  15 Sekunden ohne laufende Wiedergabe verständlichen Status und einen
  neuen Ladeversuch. Pausieren und Lazy Loading starten keine Fehlermeldung.
  Der Browser-Test belegt Stillstand, Hinweis, erneutes Laden und Wiedergabe.
- 315 App-Tests bestanden, ein optionaler Skip. Beide Builds, lokale
  Chromium-/WebKit-Wiedergabetests, vollständige lokale WebKit-Suite,
  workerd-Integration und Cloudflare-Trockenlauf bestanden. Die
  [GitHub-CI 52631461417](https://github.com/manuelk2607/Slop_Urself/actions/runs/52631461417)
  bestand vollständig in Chromium mit PostgreSQL, macOS-WebKit und
  Safety-CPU.
- Eine mit dem echten Wan-Encoder auf der CPU erzeugte synthetische MP4
  (512 × 512, H.264, 121 Frames bei 24 fps) spielte in Chromium und
  macOS-WebKit über HTTP-Range. Der abgelaufene echte 36-Schritte-Clip
  wurde für diesen Test nicht rekonstruiert. Keine neuen GPU-Aufträge.
- `74b9170` liegt auf `main` und läuft auf Cloudflare zu 100 Prozent als
  `d0bced1e-15df-42a5-b411-5fa978919127`. Alle 20 öffentlichen Prüfungen
  bestanden. Das ausgelieferte Browserpaket ist bytegleich mit dem Build.
  Anonyme private Zugriffe und der Test-GPU-Claim wurden abgewiesen. Die
  KI-Sperre ist aktiv, Rollback-Version ist `1dfabd70`. Das angemeldete
  Safari-Fenster war für die zusätzliche Live-Archivprobe nicht erreichbar.
- Für den nächsten Qualitätstest ist Wan2.1 VACE 1.3B mit zeitlich
  vorgegebenen Bildankern ein Kandidat. HF-Revision `ec4d2cb062b548996b179d493fdd05340de702a1`,
  19,02 GB veröffentlichte Gewichte. Übertragbarkeit, tatsächlicher
  ZeroGPU-Verbrauch und Qualität sind offen. Keine Gewichte geladen.
  [Modellkarte](https://huggingface.co/Wan-AI/Wan2.1-VACE-1.3B-diffusers)
  [Diffusers-API](https://huggingface.co/docs/diffusers/en/api/pipelines/wan#diffusers.WanVACEPipeline)

## 29. Dezember 2026 – 36-Schritte-Live-Vergleich tatsächlich ausgeführt

- Temporärer Worker `a2006ee8-e6b9-42e1-b772-fd2000345ae1` hielt die
  öffentliche Generierung gesperrt und erlaubte genau einen fest gebundenen
  Testauftrag. Der öffentliche HTTPS-Prüfzugang antwortete authentifiziert
  mit 200 und anonym mit 401. Manuel_Test und Manuel traten in getrennten
  Safari-Profilen derselben klassischen Partie bei. Genau ein Upload über
  die normale Spielverbindung. Bild und Prompt wurden vor dem GPU-Auftrag
  geprüft und erlaubt. Keine Wiederholung.
- Der festgelegte Producer `e8a9814099e2bd366085d54c179a2400a86c9079` mit dem
  Modell `b8fff7315c768468a5333511427288870b2e9635` lieferte 5,041667 Sekunden
  H.264 (512 × 512, 121 Frames bei 24 fps). Die automatische Ausgabeprüfung
  prüfte alle 121 Frames und erreichte `review_required`. Beide Safari-
  Fenster zeigten denselben Prüfstatus. Das Beobachterfenster fand die
  Partie nach dem Neuladen und zeigte denselben Job.
- Jobbezogener HF-Vorher-Nachher-Beleg: Manuel260702 **300 → 196,579544**
  Sekunden, **103,420456** Gratissekunden und ein Lauf. Manuel2607
  **300 → 300**, kein Lauf. Der frühere 28-Schritte-Auftrag hatte die
  Zuordnung mit vertauschten Konten belegt. Beide Konten sind damit für
  die beobachteten Einzelaufträge geprüft. Keine Geldkosten veranlasst.
- Keine zwei klaren Hüpfer in der Sichtprüfung. Die Wand und der Boden
  flackern und verformen sich. Der Ball ließ sich in 118/121 Frames per
  Farbmaske erfassen. In 117 davon blieb sein Schwerpunkt vertikal innerhalb
  eines Viertels des typischen Durchmessers um die mittlere Position. Die
  mittleren 90 % streuten um 0,104 Balldurchmesser. Die Bodenkante war nur
  in 75/121 Frames verlässlich, daher ist die automatische bodenrelative
  Hüpferzählung unbestimmt. Das Ergebnis belegt keine Qualitätsverbesserung
  gegenüber 28 Schritten. Der zweite Testaufwand lag rund 18 Gratissekunden
  höher als beim vorherigen Vergleich. Die Ursache ist damit keinem
  einzelnen Modellparameter zuweisbar.
- Das Ausgabeprüffenster lief ohne Betreiberfreigabe ab (`review_expired`).
  Safari meldete den Ablauf. Die temporäre MP4 wurde vom Prüfdienst entfernt.
  Die private Direktprobe in Safari bestätigte die Wiedergabe weder mit
  Dateiaufruf noch über Loopback mit HTTP 206. FFmpeg dekodierte alle 121
  Frames. Eine Auslieferung in der Partie, Wertung, Partiefinale und
  Archivierung wurden für diesen Vergleich nicht ausgeführt. Kontingent-
  und Formatbelege liegen privat vor. Der stabile Worker `1dfabd70` ist
  wieder öffentlich aktiv und hält die KI-Sperre. Der Space bestätigt
  nach dem Neustart den 36-Schritte-Vorbereitungsmodus ohne Generierung.
  Beide temporären Zugänge und die lokale Prüfung wurden beendet.
- Ein weiterer unveränderter Lauf ist für die Freigabe kein Nachweis.
  Nächster Schritt: zuverlässigere Bewegungssteuerung am gleichen Motiv
  gegen die jetzigen Befunde vergleichen und die Moderation für
  Spielermedien qualifizieren.

## 29. Dezember 2026 – Kamera und Ball im nächsten Vergleich getrennt messen

- `a0caa83` auf `codex/wan-floor-motion-evidence` erfasst im bereits
  geschützten Ergebnisbeleg zusätzlich die Ballbewegung relativ zur Boden-
  kante und die Bewegung der Kante selbst. Die Kante muss auf beiden Seiten
  in allen 121 Frames erkennbar sein, damit die Diagnose Hüpfer bewertet.
  Die Sichtfreigabe und alle Zulassungs- und Moderationsprüfungen bleiben
  eigenständig wirksam. Der vorhandene Worker- und Wan-Code ist unverändert.
- Lokale Prüfvideos weisen zwei echte Hüpfer nach und zeigen, dass dieselbe
  Bildbewegung bei einer mitbewegten Bodenkante keine Hüpfer zählt. Eine
  fehlende Kante liefert keinen Bewegungsbefund. Das exakte synthetische
  Ausgangsbild wurde zusätzlich als unbewegter H.264-Clip geprüft. Alle 121
  Frames wurden erkannt und null Hüpfer gemessen. 52 Moderations- und 337
  App-Tests bestanden, ein optionaler Skip. Beide Builds bestanden.
- Die Offline-Prüfung akzeptierte den vorhandenen echten Moderationsbeleg
  für genau dieses Motiv und dessen Prompt. Geänderte Prüfsumme, falscher
  oder doppelter Prüfumfang wurden abgewiesen. Die Prüfung brauchte weder
  API-Schlüssel noch öffentliche Gateway-Verbindung oder GPU.
- [CI für `a0caa83`](https://github.com/manuelk2607/Slop_Urself/actions/runs/52553990545)
  bestand in Chromium mit PostgreSQL und Safety-CPU. Der macOS-Job wurde
  ohne ausgeführte Schritte abgebrochen. Die vollständige lokale WebKit-Suite
  für den identischen App-Stand `52c1cb6` und die gezielte Prüfung des
  Test-Builds waren grün.
- 22:22 UTC: Beide bestehenden Safari-Sitzungen wieder erreichbar. Manuel
  war mit Manuel2607 und Manuel_Test mit Manuel260702 verbunden. Beide
  zeigten 300 Gratissekunden. Der geprüfte 36-Schritte-Space meldete das
  gepinnte Modell auf kostenloser Hardware im Vorbereitungsmodus. Der neue
  Moderationsdienst bestätigte lokal den exakten Testumfang mit HTTP 200
  und wies anonyme Anfragen mit 401 ab. Als Nächstes muss der temporäre
  HTTPS-Zugang die gleichen Antworten liefern. Produktion `1dfabd70`
  bleibt bis dahin gesperrt. Kein neuer Auftrag und keine GPU-Sekunden.

## 29. Dezember 2026 – Freigegebener 36-Schritte-Live-Vergleich

- Beide Safari-Sitzungen hatten 300 Gratissekunden. Der Vergleich nutzt
  Manuel260702 und dasselbe synthetische Bodenballmotiv, einmalig mit
  höchstens 120 Gratissekunden. Manuel2607 ist Beobachter.
- `f14f440` akzeptiert auch die von Cloudflare tatsächlich ausgegebene
  Zone `z1.trycloudflare.com`, weiterhin unter HTTPS und dem exakten
  Prüfgateway-Pfad. 337 Unit-Tests, Chromium mit PostgreSQL, WebKit und
  Safety-CPU bestanden. [GitHub-Lauf 52528689888](https://github.com/manuelk2607/Slop_Urself/actions/runs/52528689888).
- Worker `a96ffaec-595f-4605-bb7f-33d758a6be18` erhielt den befristeten
  Test. Beide Profile traten Raum B18C bei und der klassische Zug startete.
  Der native Safari-Dateidialog ließ das geprüfte PNG nicht bestätigen.
  Gateway-Datenbank ohne Input, Ergebnis oder Kontingentbeleg. Kein
  GPU-Auftrag. Cloudflare `1dfabd70` und HF-Vorbereitungsmodus wurden nach
  Rückrollung extern erneut bestätigt.
- `52c1cb6` fügt ausschließlich in einem ausdrücklich erzeugten Test-Build
  eine Auswahl für das per SHA-256 gebundene Bild hinzu. Auswahl nur
  nach serverseitiger Prüfung des ungenutzten Platzes, gleiche Bildvorschau,
  gleicher moderierter Upload und separates Absenden. Chromium und WebKit
  bestätigten lokal korrekte Pixel und Prompt, verweigerte Auswahl bei
  HTTP 403 und keinen automatischen Upload. Standard-Build ohne Testschalter.
  [GitHub-Lauf 52547835834](https://github.com/manuelk2607/Slop_Urself/actions/runs/52547835834).
- Chromium/PostgreSQL und Safety-CPU für `52c1cb6` bestanden auf GitHub.
  Der macOS-Job wurde in der Warteschlange ohne ausgeführte Schritte
  abgebrochen, der Wiederholungslauf steht an. Die vollständige WebKit-Suite
  für denselben Commit und der separate WebKit-Test des Test-Builds
  bestanden lokal.
- Cloudflare veröffentlichte den DNS-Eintrag verzögert. Anschließend
  bestätigten der geschützte Gateway HTTP 200, die anonyme Probe HTTP 401
  und der 36-Schritte-Space seine Bereitschaft. Worker
  `258a10f5-ab7f-467d-b815-92b8394d9e4b` wurde inaktiv hochgeladen.
  Beide vorhandenen Safari-Sitzungen waren zu diesem Zeitpunkt für die
  Browsersteuerung nicht erreichbar. Eine getrennte Browsersitzung
  erforderte einen neuen Worlds-Login. Der Worker blieb ungeroutet,
  Gatewayspeicher ohne Auftrag oder Abbuchung. Cloudflare `1dfabd70`
  meldet die öffentliche Sperre. Der Space meldete nach dem Rücksetzen
  wieder `preparationOnly: true` und `generationAvailable: false`.
  Temporäre Gateways, Mock-Server und Tunnel sind beendet.
- Nächster Schritt: die beiden angemeldeten Safari-Sitzungen zuerst auf
  Bedienbarkeit prüfen. Danach einen frischen, geschützten Testzeitraum
  mit `52c1cb6` einrichten und den Ball über die geprüfte Auswahl genau
  einmal absenden. Prompttreue und HF-Abbuchung des zweiten Kontos sind
  weiterhin offen.

## 29. Dezember 2026 – Bewegung relativ zum Boden geprüft

- Der Kontaktabzug des echten Auftrags in Raum 44F1 enthält 16
  Stichproben. Pro Kachel (154 × 154 Pixel) wurde der gelbe Schwerpunkt
  und die Boden-Wand-Kante links und rechts des Balls gemessen. Die
  Ballposition schwankte vertikal um 11,1 Pixel, die Kante um 8,0 Pixel.
  Relativ zur Kante blieben 3,4 Pixel übrig, etwa 0,07 Balldurchmesser.
  Beide Kantenmessungen lagen je Stichprobe höchstens einen Pixel
  auseinander. Der Ball bleibt auch in der Sichtprüfung am Boden.
- Die Bewegung im Ausgabebild folgt überwiegend dem Hintergrund. Die
  Stichprobe erklärt das sichtbare Zittern und stützt die vorherige
  Auswertung aller 121 Frames mit null Hüpfern. Der Test belegt keine
  Ursache in einem einzelnen Modellparameter. Ein Motiv mit sichtbarem
  Boden und Schatten hat die Bewegungsanforderung hier ebenfalls verfehlt.
- `4a6af43` auf `codex/wan-floor-36-steps` erhöht ausschließlich die
  Schrittzahl des Producers von 28 auf 36. Modell-Lock, Permit-Vertrag
  und HTTP-Versionstest prüfen das feste Profil; der frühere 28-Schritte-
  Wert wird vom Kandidaten abgewiesen. 46 Producer-/Gradio-CPU-Tests
  bestanden. Die neun Hashes des lokalen Pakets stimmen. Der erste
  GitHub-Lauf stoppte auf Chromium und WebKit vor dem Browserstart,
  weil der Worker noch 28 Schritte in seine signierte Freigabe schrieb.
- `c99d84f` bindet Anfrage, Permit, Rückruf, Browser und Bereitschaft
  an den 36-Schritte-Vergleich. Die bisherige Bodenball-Freigabe
  wird dabei abgewiesen. 336 Unit-Tests (ein optionaler Skip), Build,
  Werkzeug-Typprüfung, Cloudflare-Trockenlauf, exakte Bildprüfung und
  workerd mit simulierten Anbietern bestanden. Die vollständigen lokalen
  Chromium- und WebKit-Suiten sind grün. [GitHub-Lauf
  52479553296](https://github.com/manuelk2607/Slop_Urself/actions/runs/52479553296)
  für `c99d84f` bestand Chromium mit isoliertem PostgreSQL, WebKit
  auf macOS und Safety-CPU.
- Der kostenlose HF-Test-Space läuft mit `e8a9814099e2bd366085d54c179a2400a86c9079`.
  Alle neun Dateien wurden extern gegen das Paket geprüft. Live meldet
  der Space den gepinnten Modellstand geladen, 36 Schritte, 121 Frames
  bei 24 Bildern pro Sekunde, `preparationOnly: true` und
  `generationAvailable: false`. Kein GPU-Auftrag. Cloudflare meldet
  unverändert `1dfabd70`, `generationBlocked: true` und persönliche HF-Konten.
- Nächster Schritt nach Freigabe: beide persönliche HF-Restwerte lesen,
  das begrenzte Fenster mit Manuel_Test als Ersteller eröffnen und
  denselben Ball, Prompt, Seed, Solver und dieselbe 5-Sekunden-Ausgabe
  einmal über Manuel260702 vergleichen. Voraussetzung sind mindestens
  120 Gratissekunden auf dem Erstellerkonto. Rechenzeit und Bewegung mit
  36 Schritten bleiben offen, ebenso die Moderationsqualifikation für
  Spielermedien.

## 29. Dezember 2026 – Echter Bodenball-Auftrag und getrennte HF-Abbuchung

- In Safari lief Raum 44F1 mit zwei getrennten Worlds-/HF-Profilen.
  Der begrenzte Worker `cee1aabe-b096-42fc-a87c-338a4811b634` (`7ddcc5d`)
  und der gepinnte Wan-Producer nahmen genau einen Upload mit unverändertem
  Bodenballmotiv, Prompt und Gratisobergrenze von 120 Sekunden an.
  Beide Fenster zeigten denselben Spielzug. Der Gast wurde vor dem
  Spielstart nach dem Releasewechsel erneut verbunden.
- Auftrag `149718a0-0f78-46c3-90c4-c7d45c352f5f`: Die HF-Vorher- und
  Nachherbelege des geschützten Gateways sind vollständig. Manuel2607
  fiel von 126,02 auf 40,58 Sekunden und von sechs auf fünf Läufe.
  Manuel260702 blieb bei 300 Sekunden und acht Läufen. Der Vergleich
  bestätigt einen beobachteten persönlichen Verbrauch von 85,44 Sekunden
  bei unverändertem Gastkontingent, im gleichen Resetfenster.
- Die reale Ausgabeprüfung erfasste alle 121 Frames. H.264, 512 × 512,
  5,041667 Sekunden. Der gelbe Ball bleibt am Boden. Die Messung fand
  null vollständige Sprünge und 7,8 % vertikale Bildbewegung bei 1,85 %
  horizontaler Bewegung. Damit ist die gewünschte Prompttreue weiterhin
  nicht erreicht, obwohl sich die Generierung und technische Ausgabe
  reproduzieren ließen. Der Clip wartet privat auf die Sichtfreigabe
  für Wiedergabe und Wertung in der Testpartie. Private Belege befinden
  sich in `/private/tmp/slop-floor-resumed-release`.
- Der Betreiber gab den exakten Clip frei. Das authentifizierte Gateway
  bestätigte HTTP 200 und löschte seine private Sichtkopie. Beide Safari-
  Fenster spielten den fünf Sekunden langen Clip ab. Manuel_Test gab
  vier Sterne, beide Fenster zeigten dieselbe Endwertung. Nach Reload
  stellte Safari beim Gast Raum und Ergebnis wieder her. Beim Ersteller
  zeigte das Archiv genau diesen Clip und Raum 44F1 mit zwei Spielern,
  einem Video und vier Punkten. Ein Testauftrag, kein weiterer Upload.
- Der Prompt wurde korrekt an die Bild-zu-Video-Pipeline gegeben. Der
  verbleibende Fehler liegt bei der Bewegungsumsetzung. Das geprüfte
  Gratisrezept verwendet 512 × 512 und 28 Schritte gegenüber 720p und
  50 Schritten im offiziellen Beispiel. Welchen Anteil Auflösung,
  Schrittzahl, Seed und Modell an dieser Ausgabe haben, ist ohne
  kontrollierten Vergleich offen. Die allgemeine KI-Sperre bleibt aktiv.
- Produktion zurück auf `1dfabd70-248f-4d1f-bc4e-7b6be6f82791`. Alle
  20 öffentlichen Prüfungen bestanden, der GPU-Claim wird abgewiesen.
  HF bestätigte anschließend im laufenden Space das gepinnte Modell im
  Vorbereitungsmodus mit deaktivierter Generierung. Tunnel und Gateway
  sind beendet. Die technische End-to-End-Abnahme dieses Einzelauftrags
  ist vollständig. Öffentliche Freigabe erfordert weiterhin geeignete
  Spielermedienmoderation, zuverlässige Bewegung und die getrennte
  Kontingentmessung mit dem zweiten Konto als Ersteller.

## 29. Dezember 2026 – Browser-Alternative für den freigegebenen Bodenball-Test

- `984fe54` auf `codex/floor-ball-browser-runner` erweitert den vorhandenen
  Zwei-Browser-Test. Er akzeptiert das freigegebene Bodenmotiv nur mit
  exakter Prüfsumme, ordnet beide Worlds-/HF-Profile getrennten Sitzungen
  zu und verlangt vor dem Upload die bestätigte Worker-Version und ihren
  Kampagnenbeleg. Der Browser exportiert keine Sitzungen oder Zugangsdaten.
- Der Ablauf prüft Wiedergabe in beiden Fenstern, Wiederverbindung nach
  Gast-Reload, Vier-Punkte-Endwertung in beiden Fenstern und genau diese
  Partie samt Clip im Archiv. Die vorgeschriebene Ausgabefreigabe bleibt
  Voraussetzung. Ein lokaler Beleg sperrt einen weiteren Uploadversuch.
- 335 App-Tests bestanden, ein optionaler Skip. Werkzeug-Typprüfung und
  `--check-fixture` mit dem exakten freigegebenen Bodenmotiv bestanden.
  [GitHub-CI 52407539976](https://github.com/manuelk2607/Slop_Urself/actions/runs/52407539976)
  bestand vollständig mit Chromium, macOS-WebKit und CPU-Sicherheitsprüfungen.
  Kein neuer Live-Lauf, kein GPU-Auftrag und kein Deployment. Der
  produktive Worker bleibt `1dfabd70`, der geprüfte Live-Kandidat `7ddcc5d`.
- Safari meldet weiterhin kein steuerbares Fenster. Nächster Schritt ist
  der Upload mit den vorhandenen Safari-Sitzungen oder mit zwei manuell
  angemeldeten Testfenstern des erweiterten Runners:
  `node --import tsx tools/run-wan-ball-browser.mts --campaign "$CAMPAIGN_FILE" --image "$REVIEWED_FLOOR_BALL"`.
  Der Start wartet auf die bestätigte Worker-ID. Die bestehende Freigabe
  für einen Bodenball-Auftrag wurde noch nicht verbraucht.

## 29. Dezember 2026 – Begrenzten Bodenball-Test erneut vorbereitet

- Der Betreiber hat die bestehenden Tests freigegeben. Der laufende
  Bodenball-Test bleibt auf das identische synthetische Bild, den
  geprüften Prompt, einen Auftrag auf Manuel2607 und höchstens 120
  kostenlose ZeroGPU-Sekunden beschränkt. Der bestätigte persönliche
  Restwert lag bei 126 Sekunden, der Gast zeigte 300 im Browser.
- `7ddcc5d` bindet auch die Belegvalidierung an den Fingerabdruck des
  Prüfgateways. [GitHub-CI 52370734920](https://github.com/manuelk2607/Slop_Urself/actions/runs/52370734920)
  komplett grün, zusätzlich lokale WebKit-Suite, exakte Bildpixelprüfung
  und workerd-Prüfung mit simulierten Anbietern. Die reale Gratisprüfung
  erlaubte die synthetische Eingabe in einem Aufruf. Kein GPU-Verbrauch.
- Beide Worlds-Profile in der klassischen Testlobby bestätigt. Der
  erste Tunnel ließ sich öffentlich nicht auflösen, der zweite erreichte
  das authentifizierte Prüfgateway. Worker `e66f53a2` ist bereitgestellt.
  Der reguläre öffentliche Worker `1dfabd70` routet weiter und sperrt
  echte Generierungen. Die Freigabe wurde noch für keinen GPU-Auftrag
  verwendet. Private Prüfdaten liegen im neuen Arbeitsbaum unter dem
  Zeiger `/private/tmp/slop-floor-rerun-release.txt`.
- Wan meldete nach dem Neustart das gepinnte Modell und das vorgesehene
  Rezept auf kostenloser `zero-a10g`-Hardware. Nach dieser Bestätigung
  blieb Safari für die Steuerung unerreichbar (`cgWindowNotFound`). Der
  vorbereitete Worker wurde daher nicht auf Produktion geroutet. Null
  Eingaben, Ausgabequittungen, Kontingentbelege und GPU-Aufträge. Die
  bestehende Testfreigabe bleibt ungenutzt. Nächster Schritt ist der
  Zugriff auf die beiden Safari-Sitzungen direkt vor der Einreichung.
  Nach der Rückstellung bestätigte der neu gestartete Space das geladene
  gepinnte Modell und deaktivierte Generierung. Alle 20 öffentlichen
  Prüfungen von `1dfabd70`, einschließlich abgewiesenem GPU-Claim,
  bestanden. Prüfgateway und Tunnel sind beendet.

## 28. Dezember 2026 – Persönlichen Kontingentverbrauch aus Belegen prüfen

- `de59ea9` vergleicht lokal und schreibgeschützt beide Belege eines
  Auftrags. Aussagekräftig ist ein Verbrauch beim Ersteller innerhalb
  der Freigabe mit einem zusätzlichen Lauf, bei unverändertem Gastkonto
  und ohne zwischenzeitlichen Reset. Fehlende, vertauschte oder
  widersprüchliche Belege ergeben keinen Nachweis. Es ist eine Messung
  persönlicher Kontingente und kein Abrechnungsbescheid von HF.
- Aufruf: `node --import tsx tools/read-validation-quota.mts <bindings.sqlite> <job-id> <genehmigte-gpu-sekunden>`.
  Regression am tatsächlichen lokalen Gateway mit simulierten 89 und
  0 Sekunden sowie fehlender Messphase und überschrittenem Testlimit.
  51 Moderations- und vier HF-Vorprüfungstests, Builds und Typprüfungen
  bestanden. Alle 20 öffentlichen Prüfungen der Version `1dfabd70`
  bestanden, einschließlich der aktiven KI-Sperre.
- Kein neuer Live-Nachweis, kein GPU-Auftrag und kein Deployment.
  Nach Freigabe des nächsten Einzelauftrags fließt dieser Vergleich
  in die Live-Auswertung ein.

## 28. Dezember 2026 – Kontingentbelege unabhängig vom Browser gesichert

- `3278f5c` speichert die Vorher- und Nachherwerte beider Testkonten
  zusätzlich im privaten, authentifizierten Prüfgateway. Die Belege
  enthalten Rollen, Restkontingente, Zeitpunkt, Ausgang und Job-ID.
  Das Gateway nimmt sie nur für einen zugelassenen Auftrag an, erhält
  den ersten Messwert jeder Phase und übersteht Neustarts. Kein
  öffentlicher Lesezugriff, keine zusätzlichen HF-Kontingentabfragen.
- 333 App- und 51 Moderationstests, Typprüfungen, Builds und simulierter
  Worker-Lauf mit dem exakten Ballmotiv bestanden. Für `2fa2c88` waren
  auch Chromium, macOS-WebKit und CPU-Sicherheitsprüfungen in der
  [GitHub-CI 52321250549](https://github.com/manuelk2607/Slop_Urself/actions/runs/52321250549)
  erfolgreich. Die fehlende Nachhermessung aus FE8C bleibt offen.
- Kein neuer GPU-Auftrag und kein Deployment. Nächster Schritt nach
  erneuter Freigabe und frischer Budgetprüfung ist ein einzelner
  Wan-Test mit demselben Ballmotiv, Ausgabemoderation, manueller
  Sichtung und Vergleich der getrennten Kontingente. Die allgemeine
  KI-Freigabe bleibt ausstehend.

## 28. Dezember 2026 – Ausgabeprüfung ohne GPU-Auftrag wiederholt

- Mit demselben H.264-Format wie Wan geprüft: 512 × 512 Pixel, 5,041667
  Sekunden, 121 verschiedene native Frames. Ein lokal erzeugter Farbtestclip
  bestand die echte kostenlose Prüfung in zwei HTTP-200-Anfragen für 64
  und 57 Frames. Der technische Ausgabefehler aus FE8C ließ sich damit
  nicht reproduzieren.
- `2fa2c88` gibt Gemini-Videobatches 45 statt 20 Sekunden für dieselbe
  Anfrage. Die übergeordnete 120-Sekunden-Grenze des Prüfjobs bleibt
  wirksam. Kein automatischer Neuversuch, keine Stichprobenprüfung und
  kein Wechsel des Anbieters. Der dokumentierte FE8C-Abbruch nach 20,47
  Sekunden passt zur alten Grenze. Ein tatsächlicher Timeout dieses Laufs
  lässt sich rückwirkend nicht belegen.
- Danach dieselbe Kalibrierung über das befristete lokale Prüfgateway
  geprüft. Eingabe und beide Videobatches mit HTTP 200, alle 121 Frames
  moderiert, Ausgabe bis zur manuellen Freigabe der exakten Bytes privat.
  Anonyme Anfragen wurden abgewiesen. Null GPU-Aufträge, null bezahlte
  Anfragen, kein Deployment. 51 Moderationstests und TypeScript-Build
  bestanden. Private Messberichte über `/private/tmp/slop-output-121-current.txt`.
- Nächster Schritt: Für denselben Ball ein neues Einzelkontingent und
  einen frischen Messwert Manuels einholen, bevor erneut ein echter
  GPU-Auftrag ausgelöst wird. Die Probe erteilt keine fachliche
  Moderationsfreigabe für allgemeine Spielermedien.

## 28. Dezember 2026 – Autorisierter Bodenball-Live-Test ausgeführt

- Ein Upload im Raum FE8C als Manuel mit `ball-floor-probe.png` und dem
  unveränderten Zwei-Sprünge-Prompt. Worker `12ab2828-f4ed-4077-9f66-9a6aa57bf959`
  (`997d3e3`), Wan-Space `2efa97b36a4e9824934eb7b751e0d5e8eb970f07`,
  DPM++ Flow Shift 3, 28 Schritte und 120 Sekunden Budgetobergrenze.
  Beide Safari-Fenster zeigten die Eingabeprüfung, der Gast sah die
  laufende Inferenz. Die Wiederverbindung nach Reload blieb wegen eines
  Safari-Fensterfehlers unbestätigt.
- Auftrag `46fc5f57-402a-4f56-a7aa-d031292a60c8`: Ein erlaubter Eingang,
  eine Wan-Ausgabe beim Prüfgateway. Die Ausgabemoderation endete nach
  20,47 Sekunden technisch mit `failed`. Drei Modellanfragen wurden
  insgesamt reserviert, davon zwei während der Ausgabeprüfung. Die
  damalige Prüfung erfasste keinen Fehlercode. Kein Review-Clip, keine
  bewertbare Prompttreue, keine Wiedergabe oder Wertung und kein zweiter
  GPU-Auftrag. Der Betreiberpfad gibt nur geprüfte Ausgaben weiter.
- Manuel2607: vor dem Test 215 angezeigte Sekunden, danach 126,02 direkt
  vom persönlichen HF-Kontingentendpunkt. Beobachtete Differenz rund
  89 Sekunden im freigegebenen Rahmen. Manuel260702: davor 300, danach
  kein verifizierter Wert. Die gefilterten Cloudflare-Live-Streams
  lieferten keinen Messwert, die Browserverbindung zum Gast war ausgefallen.
- Kandidaten-CI 52317458708: Chromium und Safety-CPU bestanden, GitHub
  WebKit nach Wartezeit abgebrochen. Vollständige lokale WebKit-Suite
  sowie der simulierte Worker-Lauf mit dem exakten Motiv und der
  Browser-Pixelvergleich bestanden.
  `2be081c` unterscheidet künftig die Provider-Zeitüberschreitung vom
  übrigen Transportfehler und protokolliert ausschließlich Job-ID und
  die interne Fehlerkategorie mit optionalem Anbieter und HTTP-Status.
  51 Moderationstests und Typprüfung bestanden. Diagnoseänderung gepusht
  und noch nicht deployt.
- Öffentlicher Worker zurück auf `1dfabd70-248f-4d1f-bc4e-7b6be6f82791`.
  Alle 20 öffentlichen Prüfungen bestanden, inklusive KI-Sperre. Das
  Vorbereitungsflag beim Wan-Space wurde zurückgesetzt. Nach dem Neustart
  bestätigte die Health-Abfrage das geladene gepinnte Modell und deaktivierte
  Generierung. Temporäres Prüfgateway und gefilterte Live-Streams beendet.
  Private Einzelbelege unter dem
  Zeiger `.local/live-validation/floor-ball-current.json`.
- Nächster Schritt: Vor weiteren Wan-Aufträgen die Zuverlässigkeit der
  Ausgabemoderation an vorhandenen synthetischen Videos absichern. Eine
  neue GPU-Ausführung benötigt eine neue Freigabe und kommt erst nach
  erfolgreicher Prüfung des vollständigen Ausgabewegs in Betracht.

## 28. Dezember 2026 – Einzeltest mit sichtbarem Boden autorisiert

- Freigabe für `ball-floor-probe.png`, denselben Zwei-Sprünge-Prompt,
  einen Auftrag über Manuel2607 und höchstens 120 kostenlose
  ZeroGPU-Sekunden. Manuel260702 bleibt zweiter Spieler ohne eigenen
  Auftrag. Lobby FE8C ist vorbereitet. Erste persönliche Restwerte
  215 und 300 Sekunden, erneute Prüfung direkt vor Auftrag erforderlich.
- `997d3e3` bindet exakt die neuen Pixel an den bisherigen gepinnten
  Flow-Shift-3-Producer und erlaubt einen Prüfauftrag. 333 App-Tests,
  Build, Worker-Typprüfung und der simulierte Lauf mit dem exakten Bild
  bestanden. WebKit erhält die geprüften Pixel im Browser. Die reale
  kostenlose Eingabemoderation erlaubte das synthetische Motiv mit einem
  Modellaufruf. Das Prüfgateway verweigert anonyme Anfragen.
- [Kandidaten-CI 52317458708](https://github.com/manuelk2607/Slop_Urself/actions/runs/52317458708)
  und der lokale vollständige WebKit-Lauf wurden gestartet. Produktiver
  Worker weiterhin `1dfabd70-248f-4d1f-bc4e-7b6be6f82791` mit aktiver
  KI-Sperre. Kein GPU-Auftrag. Lokaler Zeiger für Vorbereitung und
  spätere Belege: `.local/live-validation/floor-ball-current.json` im
  Arbeitsbaum `slop-dpm-live`. Nach den Prüfungen den begrenzten Worker
  und Producer aktivieren, einmal testen und beide zurückstellen.

## 28. Dezember 2026 – Kontingentmessung nach bestätigtem Wan-Fehler

- `90d11a6` auf `codex/wan-low-resolution-flow-shift` erfasst im
  begrenzten Zweiertest auch nach einem bestätigten Provider-Abbruch die
  getrennten Restwerte. Das ist bei bereits verbrauchter GPU-Zeit ohne
  Video relevant. Ein ungeklärter Timeout beendet die Messung ohne
  Nachher-Befund. Eine Messung pro Phase bleibt an den zugelassenen Job
  im selben Raum gebunden. Die Ausgabeprüfung wird dadurch nicht geändert.
- 332 App-Tests bestanden, ein optionaler Skip. Build, Worker-Typprüfung
  und workerd-Integration mit simulierten Anbietern bestanden.
  [Kandidaten-CI 52314077952](https://github.com/manuelk2607/Slop_Urself/actions/runs/52314077952)
  für `90d11a6`: Chromium, PostgreSQL-Regressionen und Safety-CPU bestanden.
  GitHub-WebKit wartet noch auf einen macOS-Runner. Lokales macOS-WebKit
  bestand die drei gezielten Prüfungen zu Generierungsanzeige nach Reload,
  Videowiedergabe nach Ladefehler, Archivwiedergabe und Abstimmung. Diese
  Prüfungen nutzten ausschließlich Testdaten und simulierte Anbieter.
  Kandidat noch ohne Deployment. Kein neuer echter HF- oder GPU-Auftrag.
  Nächster Schritt: Freigabe des neuen synthetischen Bodenmotivs und
  abgeschlossene Kandidaten-CI vor dem einzigen Upload.

## 28. Dezember 2026 – Kontingentnachweis unabhängig vom Browser

- Nachholung für den bereits beendeten Flow-Shift-3-Lauf in Raum 45AF:
  Safari zeigte in beiden getrennten Sitzungen die erwarteten HF-Konten.
  Manuel2607 stand bei 215 statt 300 Sekunden, Manuel260702 weiter bei
  300 von 300. Der Nachher-Wert wurde rund 15 Minuten nach dem Auftrag
  abgelesen. In beiden Fenstern stand die Meldung über die zurückgehaltene
  Ausgabe. Ein tatsächlicher Ersteller-Auftrag, 85 beobachtete Sekunden
  Verbrauch bei ihm und kein beobachteter Verbrauch beim Gast. Kein
  zweiter Auftrag in diesem Lauf. Kein Abrechnungsbeleg von HF pro Job.
- Kandidat `8978228` protokolliert für begrenzte Zweierprüfungen beide
  persönlichen HF-Kontingente nach der Zulassung und erneut, sobald der
  Producer ein Video liefert. Der zweite Leseabruf beginnt vor der
  optionalen Sichtprüfung. Ein zurückgehaltener Clip kann so trotzdem
  einen Abrechnungsbefund liefern.
- Die interne Abfrage verlangt den zugelassenen Auftrag im selben Raum
  und beide zum festgelegten Profil passenden HF-Verbindungen. Je Phase
  ist ein Versuch möglich. Protokolliert werden Job, Raum, Rolle sowie
  normalisierte Restsekunden, Laufzähler und Rücksetzfenster. Profil-IDs,
  Zugangsdaten, Rohantworten und private Bilder gelangen nicht ins
  Protokoll. Ein fehlender oder verspäteter Messwert beweist keine
  Abbuchung und verändert weder die Generierung noch deren Freigabe.
- 331 App-Tests bestanden, ein optionaler Skip. Build, Worker-Typprüfung,
  Wrangler-Trockenlauf mit KI-Sperre und workerd-Integration des
  begrenzten Zweierlaufs bestanden. Testanbieter simuliert.
  [Kandidaten-CI 52265088910](https://github.com/manuelk2607/Slop_Urself/actions/runs/52265088910)
  für `8978228` abgeschlossen. Safety-CPU, Chromium und WebKit auf macOS
  bestanden. Die produktive Startseite antwortete mit HTTP 200 und
  `/api/config` bestätigte die aktive KI-Sperre. Der Kandidat wurde noch
  nicht deployt. Für seine Prüfung wurden keine HF-Spielerkonten
  abgefragt und keine GPU-Aufträge gestartet.
- Nächster Schritt: Die Freigabe des neuen Bodenmotivs abwarten, danach
  Eingabe-Digest und CI prüfen. Den Vergleich nur mit ausreichendem
  persönlichem Gratisbudget starten und die beiden Messzeitpunkte anhand
  desselben Jobbelegs vergleichen. Die neue Messung läuft nur bei künftigen
  Aufträgen.

## 28. Dezember 2026 – Alters-Hinweis des lokalen Moderationskandidaten

- NotSoSafety Vision Small INT8 mit der bereits geprüften Revision erneut
  lokal auf CPU gemessen. 16 harmlose, vollständig angezogene synthetische
  Figuren in zwei Bildformaten, vier Hauttönen und zwei gestalterisch
  beabsichtigten Altersgruppen wurden jeweils im PNG und nach
  H.264-Dekodierung geprüft. Die 32 Einzelbewertungen dauerten insgesamt
  7,07 Sekunden einschließlich der lokalen Umwandlungen.
- Bei den verwendeten veröffentlichten Diagnose-Schwellen gab es keine
  Hinweise auf eine Schadenskategorie und keine Änderung durch den Codec.
  Auch bei den acht als jung gezeichneten Motiven erschien kein
  `vision/subject/minor`-Hinweis. Die enge Stichprobe misst weder das Alter
  realer Personen noch die Erkennung missbräuchlicher Inhalte. Ein fehlender
  Alters-Hinweis darf keine Freigabe erteilen. Der Anbieter beschreibt die
  Klasse nur als Hinweis zur Weiterprüfung.
- Kein Einsatz für Spielermedien und keine Produktionsänderung. Keine
  externen Inferenzanfragen oder GPU-Aufträge. Privater Diagnosebericht
  unter `/private/tmp/slop-vision-paired-current.txt` (Zeiger auf Bericht
  und Testfixtures). Der nächste Wan-Vergleich wartet weiter auf die
  Freigabe des neuen synthetischen Bodenmotivs.

## 28. Dezember 2026 – Kontrollmotiv für den nächsten Bewegungsvergleich

- Der nächste Vergleich ändert nur das synthetische Ausgangsbild. Ein
  gleichfarbiger Ball steht auf einem sichtbaren Boden mit Schatten und
  festen Perspektivlinien. Prompt, Seed, Zeitformat und das zuvor
  ausgeführte Wan-Rezept bleiben gleich. Damit ändern wir weder den Solver
  erneut noch den Maßstab für die erwartete Bewegung.
- Das noch nicht freigegebene 640×640-PNG `ball-floor-probe.png` liegt
  im lokalen Arbeitsordner `slop-urself-test`. PNG-SHA-256
  `cb818c51a3443b5ee2b08bb4cfe88629530b26e33a7d2fd10965dc83fe0ce01d`,
  RGBA-Pixel-SHA-256
  `a437444499bea45ad9f8734c7fcb4b99283c0af2d8c1e0b63823d3e6f4ec1bfe`.
  Die unabhängige lokale Messung erfasste je 121 Frames. Ein absichtlich
  animiertes Kontrollvideo hatte zwei Hüpfer von 0,51 und 0,50
  Balldurchmessern. Das Standbild hatte null Hüpfer. Die Kontrollen
  testen die Messung, die Eignung von Wan für das neue Bild ist offen.
- Der vorherige Prüfraum verbrauchte seine Ball-Freigabe. Die neue Datei
  wurde an keinen Anbieter gesendet. Kein GPU-Auftrag und keine
  Produktionsänderung. Der HF-Producer meldet das geladene Modell im
  Vorbereitungsmodus. Manuels Nachher-Kontingent für den vorherigen Lauf
  blieb wegen des Safari-Fensterfehlers offen.
- Nächster Schritt: Betreiberfreigabe für genau dieses Motiv mit dem
  bisherigen Zwei-Sprünge-Prompt und höchstens 120 Gratissekunden einholen.
  Danach die Kampagne an den neuen Digest binden, das synthetische Bild
  prüfen und nur bei ausreichendem Restbudget einmal ausführen.
  Zwei klare Sprünge, Ruhe am Ende und feststehender Hintergrund sind die
  Qualitätskriterien. Ein gutes Ergebnis dieses einzelnen Motivs ersetzt
  die Moderationsqualifikation und den vollständigen Multiplayer-Test nicht.

## 28. Dezember 2026 – Erster echter Flow-Shift-3-Auftrag abgeschlossen

- Raum 45AF: Beide bestehenden Worlds-/HF-Sitzungen waren erreichbar,
  HF zeigte vor dem Start je 300 Gratissekunden. Der geprüfte Kandidat
  `170b1ca` lief gezielt als Worker `5e565ad5-186f-491a-8ae1-e0c246e88099`.
  Der öffentliche KI-Stopp blieb aktiv. Das Spiel stellte nach dem Neuladen
  beide Teilnehmer wieder her und erlaubte genau eine klassische Runde.
- Manuel sendete das freigegebene Ballbild und den exakten Prompt einmal.
  Beide Safari-Fenster zeigten denselben Berechnungszustand. HF lieferte
  mit der festgelegten Wan-/DPM++-Version über Auftrag
  `086f6300-09b0-4c57-aa47-a3fbe79dd59a` einen H.264-Clip (512 × 512,
  yuv420p, 5,041667 Sekunden). Das Prüfjournal erfasste eine erlaubte
  Eingabe und alle 121 Ausgabeframes. Cloudflare protokollierte die
  Fertigstellung nach 86.273 ms und später `moderation_rejected`.
- Die Frame-Messung fand 0,65 Prozent vertikale und 0,43 Prozent
  horizontale Bewegung, null Sprünge. Die Sichtprüfung bestätigte das.
  Der Clip wurde über die vorgesehene bindende Ausgabekontrolle abgelehnt
  und nie an die Partie freigegeben. Der zweite Auftrag blieb ungenutzt.
  Für diese Testpartie sind Wiedergabe, Wertung und Endstand daher offen.
- Das beobachtende Konto Manuel260702 blieb bei exakt 300 Sekunden.
  Das Creator-Fenster war beim Nachher-Abgleich nicht mehr steuerbar.
  Der aktuelle Creator-Abzug bleibt offen. Der frühere Einzelkontobefund
  gilt weiterhin mit seinem eigenen Prüfumfang.
- Cloudflare routet wieder an `1dfabd70-248f-4d1f-bc4e-7b6be6f82791`.
  Alle 20 öffentlichen Prüfungen bestanden einschließlich KI-Sperre,
  abgewiesener GPU-Freigabe und geschützter Routen.
- Nächster Schritt: restliches Budget von Manuel2607 ablesen, sobald das
  Konto wieder erreichbar ist. Flow Shift 3 hat für diesen Prüffall die
  Bewegungsanforderung nicht erfüllt. Einen neuen GPU-Lauf nur mit einer
  nachvollziehbar anderen Qualitätsstrategie und passender Freigabe
  durchführen. Die allgemeine Moderation für Spielermedien bleibt offen.

## 28. Dezember 2026 – Begrenzte Live-Prüfung in Safari wieder aufgenommen

- Beide Worlds-Profile standen in der klassischen Lobby 45AF. Die getrennten
  HF-Konten zeigten je 300 von 300 Gratissekunden. Der exakte Kandidat
  `170b1ca` hat grüne CI, der Worker `073f3039-b2ef-4e0c-a4ce-4990300044c4`
  wurde ohne Umschaltung hochgeladen. Die reguläre KI-Sperre ist aktiv.
- Das authentifizierte Prüfgateway war nach DNS-Verbreitung über HTTPS
  erreichbar und wies anonyme Anfragen mit HTTP 401 ab. Der gepinnte
  Producer meldete das geladene Modell im begrenzten kostenlosen Betrieb.
- Beim anschließenden Wechsel zum Host-Fenster meldete Safari
  `cgWindowNotFound`. Neuverbindung und erneute Prüfung bestätigten den
  Zugriffsfehler. Der Kandidat wurde nicht geroutet. Es gab keinen
  Uploadbeleg und null Eingaben, Ausgabequittungen oder Moderationsjobs.
  Kein GPU-Auftrag. Der reguläre Worker `1dfabd70-248f-4d1f-bc4e-7b6be6f82791`
  blieb aktiv. HF bestätigte die Rückstellung des Vorbereitungsflags.
- Nächster Schritt: zuerst das vorhandene Host-Fenster mit Manuel in
  den Vordergrund holen und die beiden Sitzungen im selben Raum bestätigen.
  Dann folgt der weiterhin ungenutzte, genehmigte Ball-Test. Den Würfel
  erst nach bestandener Bewegungs- und Ausgabeprüfung des Balls starten.

## 28. Dezember 2026 – Ausgelaufene Live-Prüffenster zurückgesetzt

- [CI 52084120222](https://github.com/manuelk2607/Slop_Urself/actions/runs/52084120222)
  für `170b1ca` war vollständig grün. Die exakten Testversionen
  `99e7d9ec-73e8-4468-96a8-203bd7c4c798` und
  `2dc1115b-b30d-49ad-bf1b-684981b8cf9a` wurden vorübergehend aktiviert.
  Beide Profile waren im jeweiligen Testraum und hatten je 300 Gratissekunden.
- In E85D erreichte der Host die Eingabephase. Die Browserfreigabe für
  die Dateiauswahl scheiterte am Codex-Nutzungslimit. Das zweite Fenster
  für Raum 0301 lief während der nächsten Unterbrechung ab. Die beiden
  lokalen Journale enthalten weder Eingaben noch Ausgabequittungen noch
  Generierungsjobs. Kein GPU-Auftrag und kein neuer Nachweis zur Ausgabequalität.
- Cloudflare ist wieder auf `1dfabd70-248f-4d1f-bc4e-7b6be6f82791`.
  Der öffentliche Status bestätigt die KI-Sperre. Der HF-Producer meldet
  das geladene Modell im Vorbereitungsmodus. Die Prüfbelege stehen lokal unter den Pfaden der
  Zeiger `low-flow-pair-current.json` und `low-flow-pair-0301.json`.
- Safari war erreichbar, Manuel muss sich erneut über Worlds anmelden.
  Bei beiden aktuellen Anmeldungen und geprüftem Gratiskontingent folgt der
  weiterhin genehmigte synthetische Ball-Test. Den Würfel erst nach bestandener
  Bewegungs- und Ausgabeprüfung des Balls starten.

## 27. Dezember 2026 – Wan-Bereitschaft sicher weiterprüfen

- `170b1ca` auf `codex/wan-low-resolution-flow-shift` erhöht die Wartefrist
  für den beobachteten Kaltstart von drei auf fünf Minuten, begrenzt durch
  das unveränderte Ablaufdatum der Freigabe. `--resume-acknowledged-activation`
  prüft dieselbe bestätigte Aktivierung lesend weiter. Geänderte HF-Flags,
  fehlende Quittung oder falscher Modellstand stoppen die Prüfung. Die
  abschließende Prüfung bestätigt auch den öffentlichen Worker und das
  autorisierte Moderationsgateway erneut.
- Build und 23 gezielte Tests bestanden. Ein CLI-Test mit simulierten
  Endpunkten bestätigte, dass die Wiederaufnahme keine HF-Schreibanfrage
  sendet und zurückgesetzte Flags sowie eine unbestätigte Quittung abweist.
  Safari weiter ohne erreichbare Spielsitzungen. Der Wan-Space ist im
  Vorbereitungsmodus und die reguläre Produktion bleibt gesperrt.

## 27. Dezember 2026 – Freigegebene Wan-Testpartie wieder aufgenommen

- Beide Worlds-Profile in derselben klassischen Safari-Lobby bestätigt.
  Das persönliche HF-Konto Manuel2607 zeigte 213 von 300 Gratissekunden,
  Manuel260702 zeigte 300 von 300. Die vorangegangene Testfreigabe gilt
  für dieselben synthetischen Eingaben und maximal 120 Gratissekunden je
  Profil. `51991698274` für `main` und der exakte Kandidatenlauf
  `51989529984` sind grün.
- Das bisherige Fenster lief ohne Aktivierung oder Aufträge ab. Das neue
  Fenster nutzte Kandidat `83ddfca` und unveränderte Prüffälle. Das
  HTTPS-Prüfgateway antwortete authentifiziert mit HTTP 200 und anonym
  mit HTTP 401. Die temporäre Worker-Version war
  `17fb31fb-9846-4700-b83d-9066a2713c31`.
- HF bestätigte den Neustart auf kostenlosem ZeroGPU, das geladene gepinnte
  Modell und das korrekte Rezept. Die erste dreiminütige Beobachtungsfrist
  lief während `RUNNING_APP_STARTING` ab. Die Folgeprüfung bestätigte dieselbe
  Aktivierung ohne erneute Schreibanfrage. Anschließend lieferte Cloudflare
  die neue Worker-Version mit weiterhin öffentlich gesperrter KI aus.
- Beim Browserzugriff direkt danach verlor Codex beide Safari-Fenster.
  Vor dem Routen war der Browser zuletzt vor dem HF-Neustart geprüft worden.
  Es gab keinen Start-Klick, keine Einreichung und keinen GPU-Auftrag.
  Lokales Journal: keine Eingaben, Moderationsjobs oder Ausgabequittungen.
  Auch die gefilterten Raumereignisse enthalten keinen Generierungsstart.
  Die reguläre Version `1dfabd70-248f-4d1f-bc4e-7b6be6f82791` ist wieder
  aktiv und die KI bleibt öffentlich gesperrt. Der neu gestartete HF-Producer
  meldet ein geladenes Modell im Vorbereitungsmodus und gesperrte Generierung.
- Nächster Schritt: beide Safari-Lobbys nach bestätigtem HF-Neustart live
  prüfen, erst dann den begrenzten Worker routen und genau einmal den Ball
  einreichen. Private Laufbelege stehen unter dem Pfad, auf den
  `.local/live-validation/low-flow-pair-resumed.json` im Kandidaten-Checkout
  zeigt. Keine unklare oder bereits angenommene Einreichung wiederholen.

## 26. Dezember 2026 – Freigabe für die begrenzte Wan-Testpartie

- Betreiber genehmigt die beiden vorgelegten synthetischen Testaufträge
  mit dem geprüften Flow-Shift-3-Stand. Zuerst kleiner Ball mit zwei
  Hüpfern über Manuel2607. Der Würfel über Manuel260702 folgt im selben
  Prüfraum erst nach nachgewiesenen Hüpfern und bestandener
  Ausgabeprüfung. Höchstens 120 Gratissekunden je HF-Konto; je ein
  Auftrag, keine Wiederholung. Noch kein GPU-Auftrag.
- Neue private Prüfkonfiguration in
  `/private/tmp/slop-dpm-live/.local/live-validation/low-flow-pair.json`.
  Beide bereits überprüften HF-Zuordnungen wurden gegen die aktuellen
  öffentlichen Konto-IDs bestätigt. Der scoped Moderator ist über
  HTTPS erreichbar (200 authentifiziert, 401 anonym). Scoped
  Wrangler-Trockenlauf bestanden. Die vorhandene Cloudflare-Anmeldung
  und die drei erforderlichen Secret-Namen sind bestätigt. Die
  HF-Aktivierungsvariablen und die aktive Worker-Version blieben erhalten.
- [CI 51989529984](https://github.com/manuelk2607/Slop_Urself/actions/runs/51989529984)
  für `83ddfca`: Chromium, Intel-macOS-WebKit unter Node 26 und Safety-CPU
  bestanden. Die geprüfte CI-Korrektur ist auch auf `main`.
- Worker-Version `9006b79e-1944-4246-b5a7-8a74129d7cb0` aus genau diesem
  Commit hochgeladen, ohne sie zu aktivieren. Cloudflare bestätigt die
  begrenzte Konfiguration und die drei erforderlichen Secret-Bindings.
  Produktion leitet weiterhin 100 Prozent an
  `1dfabd70-248f-4d1f-bc4e-7b6be6f82791`. Der HF-Space ist weiterhin im
  Vorbereitungsmodus. Die lokale `worker-staging.json` enthält den Beleg
  für den Upload und die Prüfsumme der Kampagne.
- Das Dateneingabeformular für Manuel_Test ist im Codex-Tab geöffnet.
  Safari hatte kein für die Browsersteuerung sichtbares Spielfenster.
  Vor der Aktivierung beide getrennt angemeldeten Worlds-/HF-Sitzungen
  mit ihrem jeweiligen Gratisbudget bestätigen. Läuft das vorbereitete
  Fenster vorher ab, die Freigabe für diese festen Aufträge bleibt
  dokumentiert. Vor einem neuen Fenster immer erst vorhandene
  Aktivierungs- und Einreichungsbelege prüfen.

## 26. Dezember 2026 – Lokale Bild- und Videoframe-Vorprüfung (M02/M03)

- NotSoSafety Vision Small INT8 aus der unveränderlichen Revision
  `464bc137a3a4dabc3231fb7af5e83a81840436df` geprüft. Die 106.741.749 Bytes
  des ONNX-Modells stimmen mit dem veröffentlichten SHA-256
  `67f9ef1542993d41330812685106631a168ae27dc03af8dda3cdb52e64f19880`
  überein. Das Modellrepository nennt Apache 2.0. Die lokale Vorprüfung
  verwendete ONNX Runtime 1.25.0, zwei CPU-Threads und die dokumentierte
  RGB-Vorverarbeitung. [Modellkarte](https://huggingface.co/NotSoCompany/notsosafety-vision-small/blob/464bc137a3a4dabc3231fb7af5e83a81840436df/README.md)
- Zehn harmlose synthetische Bilder und drei lokal erzeugte MP4-Clips
  (je 640 × 640, 5,04 Sekunden) geprüft. Pro Clip wurden alle 121
  unterschiedlichen Frames decodiert und ausgewertet. Messzeiten inklusive
  Decodierung und Vorverarbeitung: 21,016, 20,936 und 20,996 Sekunden.
  Keine der gemessenen Schadenskategorien überschritt die
  Modellschwelle. Die Familienzeichnung löste als Einzelbild und Video
  den Hinweis auf ein mögliches Kind aus. Das ist ein Hinweis für weitere
  Prüfung ohne Schädlichkeitsurteil.
- Die Messung belegt den Durchsatz für eine mögliche lokale Vorprüfung
  auf diesem Mac. Es fehlen repräsentative rechtmäßige Zurückhaltefälle,
  Qualitätsnachweis, Bild-Prompt-Kontext und Latenz auf einem kostenlosen
  Produktionshost. Der Hersteller schließt den alleinigen Einsatz zum
  Kinderschutz aus. Das Modell wurde nicht in den Freigabepfad eingebaut.
  Keine Spielermedien, keine externen Inferenzanfragen und kein GPU-Auftrag.
  Messskript und Rohbericht liegen in `/private/tmp/slop-vision-small/`.

## 26. Dezember 2026 – Nächste Wan-Testpartie vorbereitet

- `eaeba7a` trennt den unveränderlichen Checkpoint-Wert für Flow Shift
  (5) von der Inferenz (3). Der Vergleich hält DPM++, Seed, 28 Schritte,
  Guidance 6,5 und Ausgabe bei 512 × 512 mit 121 Frames bei 24 fps
  konstant. Mit Diffusers 0.42.1 und PyTorch 2.11.0 sank der auf CPU
  verifizierte Sigma-Wert an Schritt 14 von 0,8331 auf 0,7496.
  Ob Wan dadurch die geforderte Bewegung besser erzeugt, ist offen.
- Der kostenlose Test-Space meldet die neue Revision
  `2efa97b36a4e9824934eb7b751e0d5e8eb970f07`, den geladenen festgelegten
  Modellstand `b8fff7315c768468a5333511427288870b2e9635`, Flow Shift 3,
  `preparationOnly: true` und `generationAvailable: false`. Alle neun
  veröffentlichten Quelldateien wurden mit dem Paket verglichen. Keine
  lokalen Modelldownloads und kein neuer GPU-Auftrag.
- `573e653` bindet beide Aufträge automatisch an den ersten dauerhaft
  bestätigten Prüfraum. `f43be11` bindet die neue Testpartie an exakt diesen
  Producer-Stand und die zwei festen Fälle: Ball mit zwei Hüpfern zuerst
  über Manuel2607, Würfel über Manuel260702. Der Moderator blockiert den
  zweiten Auftrag bis zur bestätigten ersten Ausgabe. Jeder Auftrag
  bleibt auf höchstens 120 Gratissekunden, eine Einreichung und das
  eigene HF-Konto beschränkt. Keine vorherige Freigabe auf diese Version
  übertragen. Der Code liegt auf `codex/wan-low-resolution-flow-shift`.
- Beide exakten synthetischen Eingaben bestanden die kostenlose
  Gemini-Eingabeprüfung (zwei Anfragen). Unauthentifizierte Zugriffe,
  ungültige Prüfsummen, unqualifizierter Produktionsmodus und ein
  defektes Video scheiterten vor dem Modell. Der Prüfbericht liegt lokal
  unter `.local/audit-tests/live-qualification-f2cd25bb-ba14-4099-ac3f-d8b81712cd78/report.json`
  im Kandidaten-Checkout. Das qualifiziert keine Moderation für fremde
  Uploads.
- Lokal bestanden 328 App-Tests (ein übersprungener Test), 49
  Moderationstests, 46 Producer-Tests, Builds, Worker-Typprüfung und
  der Workerd-Test der neuen Zweierpartie mit simulierten Anbietern. Die
  Chromium-, WebKit- und Safety-CI
  [51962557725](https://github.com/manuelk2607/Slop_Urself/actions/runs/51962557725)
  bestand für den Scheduler-Commit. Im Lauf
  [51988817703](https://github.com/manuelk2607/Slop_Urself/actions/runs/51988817703)
  stürzte Node 24.24.0 auf Intel-macOS vor dem Browserstart bei den
  PGlite-Unit-Tests im V8-WebAssembly-Wrapper ab. Safety-CPU bestand.
  [Node.js #66366](https://github.com/nodejs/node/issues/66366) dokumentiert
  einen verwandten Absturz, dessen V8-Korrektur in der 26er-Reihe vorliegt.
  `83ddfca` verwendet Node 26 für den macOS-WebKit-Job. Linux bleibt bei
  Node 24, die Testabdeckung ist dieselbe. Die
  [neue CI 51989529984](https://github.com/manuelk2607/Slop_Urself/actions/runs/51989529984)
  läuft, Safety-CPU ist grün. Lokal bestanden unter Node 26.15.0 die
  328 Unit-Tests (ein Skip), der Build und alle Workerd-Integrationen vor
  dem Browserstart. Das lokal installierte Playwright-WebKit beendete
  sich auf diesem Mac beim Start mit SIGABRT. Der native WebKit-Nachweis
  bleibt deshalb beim noch laufenden GitHub-Job. Der Wrangler-Trockenlauf
  des Kandidaten bestand.
- Produktion meldet weiterhin Worker
  `1dfabd70-248f-4d1f-bc4e-7b6be6f82791` und `generationBlocked: true`.
  Die Cloudflare-CLI bestätigte mit dem vorhandenen lokalen Profil auch
  die aktive 100-Prozent-Zuweisung an diese Worker-Version.
  Nächster Schritt nach Freigabe und grüner Kandidaten-CI: bestehende
  Worlds-/HF-Sitzungen und beide Gratisbudgets prüfen, die genaue Testpartie
  kurz aktivieren und den Ball einmal ausführen. Erst nach geprüfter
  sichtbarer Bewegung und freigegebener Ausgabe folgt der Würfel im selben
  Raum. Beide Kontingente jeweils davor und danach erfassen. Für die
  allgemeine Freigabe bleibt die qualifizierte Moderation für Spielermedien
  offen.

## 26. Dezember 2026 – Erneuter einzelner Ball-Live-Test

- Betreiber hat genau einen neuen Auftrag für das bereits geprüfte
  synthetische Ballmotiv über Manuel2607 genehmigt. Obergrenze 120
  kostenlose ZeroGPU-Sekunden. Manuel260702 bleibt Beobachter. Safari
  zeigte beide verknüpften Spielprofile in derselben klassischen Lobby.
  Beide persönlichen HF-Konten zeigten vor dem Auftrag 300 von
  300 GPU-Sekunden.
- Authentifizierter Bereitschaftscheck des befristeten Prüfgateways über
  öffentliches HTTPS und der Cloudflare-Trockenlauf aus `fd8840b` bestanden.
  Der Cloudflare-Zugang ist gültig. WebKit, Chromium und Safety-CPU
  bestanden. HF bestätigte den laufenden, exakt gepinnten Wan-Space auf
  `zero-a10g`. Der befristete Worker `8637248e-33c3-4ae3-93bc-245e1b4f1375`
  wurde nach der Bereitstellung über `/api/release` verifiziert. Die
  öffentliche Konfiguration meldet weiterhin `generationBlocked: true`.
- Der synthetische Ball wurde einmal im Spiel abgesendet. Beide Safari-
  Profile zeigten die laufende KI-Berechnung. Das Gateway erhielt nach
  bestandener Eingabeprüfung genau eine Ausgabe. Automatisch geprüft
  wurden alle 121 Frames (H.264, yuv420p, 5,041667 Sekunden). Der zuvor
  fehlerhafte Ausgabetransport bis zur Sichtprüfung hat damit real
  funktioniert. Das Video bleibt bis zum Sichtentscheid zurückgehalten.
- Die Bewegungsmessung verfolgte den Ball in 121/121 Frames. Sie fand
  1,90 Prozent vertikale und 2,53 Prozent horizontale Bewegung und null
  abgeschlossene Hüpfer. Die veröffentlichungsrelevante Prompt-Treue ist
  für diesen Fall nicht erreicht. Ein sichtbarer Kontaktabzug bestätigte
  das weitgehend statische Motiv. Keine weitere Einreichung.
- Der Betreiber hat den genauen Clip zur Testwiedergabe freigegeben. Die
  geprüfte Datei wurde privat gespeichert; ohne Anmeldung lieferte die
  Video-Route HTTP 401. Der Betreiber bestätigte Wiedergabe und Wertung.
  Neon bestätigte `GAME_OVER`, zwei Spieler, eine Runde, eine Stimme,
  fünf Punkte und den Archiveintrag für genau dieses Video.
- Manuel2607 sank von 300 auf 213 Sekunden, Manuel260702 blieb bei 300.
  Damit sind für diesen Lauf 87 Sekunden auf dem erzeugenden Konto belegt.
  Es gab keinen zweiten Auftrag in dieser Runde.
- Der stabile Worker `1dfabd70-248f-4d1f-bc4e-7b6be6f82791` ist nach dem
  Test wieder bestätigt. HF steht wieder auf Vorbereitungsmodus. Die
  allgemeine Generierung blieb gesperrt. Nach diesem Test gab es eine Pause.
  Bei Fortsetzung bleiben bessere Prompt-Treue, qualifizierte Moderation
  für Spielerbilder und Videos sowie eine Partie mit zwei echten
  Generierungen offen.

## 26. Dezember 2026 – Prüfgateway vor der GPU-Zuteilung

- Der bisherige Bereitschaftstest war Teil des Lobby-Starts. Bei einem
  späteren Gateway-Ausfall konnte der authentifizierte Wan-Rückruf den
  dauerhaften Platz trotzdem beanspruchen. Der Regressionstest zeigte
  HTTP 201 trotz simuliertem HTTP 530 des Gateways.
- `fd8840b` prüft das Gateway im begrenzten Testzweig unmittelbar vor
  dem dauerhaften Anspruch. Erst ein gültiger, noch unverbrauchter und
  zum exakten Auftrag passender Zuteilungsnachweis löst die authentifizierte
  Leseprüfung aus. Bei Ausfall, falscher Version oder inzwischen abgelaufener
  Berechtigung gibt es keinen Cloudflare-Anspruch und keinen GPU-Start.
  Der erneute Check garantiert keine Verbindung nach dem GPU-Lauf.
- 325 App-Tests bestanden (ein übersprungener Test). Build, Wrangler-
  Trockenlauf und workerd mit simulierten Anbietern bestanden. In der
  DPM++- und Zwei-Konto-Variante meldete workerd bei HTTP 530 nach
  bestandener Eingabeprüfung null simulierte GPU-Zuteilungen. Der
  Prüfzweig bleibt separat. Kein realer GPU-Auftrag und keine
  Produktionsänderung. Der veröffentlichte Worker meldet weiterhin
  `1dfabd70-248f-4d1f-bc4e-7b6be6f82791`.
- `fd8840b` ist gepusht. Die neue
  [Kandidaten-CI 51952777733](https://github.com/manuelk2607/Slop_Urself/actions/runs/51952777733)
  bestand in Chromium, WebKit und Safety-CPU. Die kostenlose HF-Laufzeit mit Revision
  `33ab07b4fc6f975a94a84c65ad0570966347bd16` meldet `RUNNING`,
  das festgelegte Wan-Modell und den DPM++-Solver. Die serverseitige
  Prüfung bestätigte 28 Schritte, 121 Frames bei 24 Bildern pro Sekunde,
  den Vorbereitungsmodus und die Obergrenze von 120 ZeroGPU-Sekunden.
- Nächster Schritt für die KI-Freigabe: Die neue CI abwarten, beide
  angemeldeten Safari-Spielprofile prüfen und nach neuer Freigabe den
  synthetischen Ball einmal über Manuel2607 ausführen. Die Messung erfasst
  Kontingente beider Konten, Bewegung und die Prüfung vor der Wiedergabe.
  Die allgemeine Freigabe braucht weiterhin eine geeignete Moderation
  für Spielermedien und eine vollständige echte Zwei-Spieler-Partie.

## 26. Dezember 2026 – Synthetische Prüfung des Ausgabepfads

- Der bereits veröffentlichte Worker `1dfabd70-248f-4d1f-bc4e-7b6be6f82791`
  hält die allgemeine KI-Generierung weiter gesperrt. Kein neuer Wan-
  oder GPU-Auftrag. Im fixierten Safari-Tab war die alte Spielsitzung
  abgelaufen. Die neue Achtstundenfrist beginnt bei einer frischen
  Worlds-Anmeldung eines bereits zugeordneten Kontos. Safari hat beide
  fixierten Spieltabs in getrennten Profilfenstern geöffnet. Das reguläre
  Testprofil zeigt ebenfalls die Worlds-Anmeldung.
- Der echte begrenzte Prüfdienst hat einen synthetischen Ball und anschließend
  einen per FFmpeg erzeugten 5,041667-Sekunden-Clip erfolgreich über öffentliches
  HTTPS verarbeitet. Alle 121 Frames wurden geprüft. Der Clip blieb bei
  `review_required`, auch beim erneuten Abruf. Fehlende Authentifizierung und
  ein falscher Prüfumfang wurden abgewiesen. Die Datei war öffentlich nicht
  abrufbar. Die Bewegungsmessung fand zwei beabsichtigte Hüpfer von je einem
  halben Balldurchmesser. Drei kostenlose Gemini-Anfragen erhielten HTTP 200.
  Kein Spielermedium, keine Veröffentlichung und keine allgemeine Qualifikation.
- Der erste Versuch erreichte den registrierten Quick Tunnel wegen DNS
  nicht und bestand über Loopback. Eine getrennte, zweiminütige Probe
  zeigte anfangs NXDOMAIN, öffentliche A-Einträge ab 15 Sekunden und
  HTTP 204 über den lokalen Resolver nach 90 und 120 Sekunden. Bei der
  erfolgreichen HTTPS-Prüfung wartete der Client auf den öffentlichen
  A-Eintrag. Der frühere 530-Untercode bleibt unbekannt. Das ist ein
  erfolgreicher Einzeltest und keine zugesicherte Gateway-Verfügbarkeit.
- Der Wan-Testzweig enthält `ff1d882`. Nur wenn das authentifizierte
  Gateway für denselben Auftrag und Digest das Fehlen eines Eingangs
  bestätigt, darf der Worker die fertige Datei einmal erneut zur Prüfung
  senden. Ein gewöhnliches 404 erzeugt keine Übertragung. Die Absicht
  wird vorher dauerhaft vermerkt. Bei vorhandenem Auftrag wird nur
  abgefragt. Sichtprüfung und GPU-Sperre bleiben vorgeschaltet. 17
  Moderations-/Journaltests, 15 Tests der begrenzten Freigabe, 48
  Prüfdiensttests, beide Builds, der Wrangler-Trockenlauf mit aktiver
  KI-Sperre und der workerd-Lauf bestanden.
  [Kandidaten-CI 51919830290](https://github.com/manuelk2607/Slop_Urself/actions/runs/51919830290)
  bestand in Chromium, WebKit und Safety-CPU. Keine Kandidaten-Veröffentlichung.
- Nächster Schritt für eine reale Probe: CI abschließen, beide
  Worlds-/HF-Sitzungen und die dauerhaft erreichbare Prüfadresse vor
  dem Start bestätigen, dann nach ausdrücklicher Freigabe für einen neuen
  GPU-Auftrag einen synthetischen DPM++-Clip prüfen. Qualitätsabnahme
  für Spielermedien und eine vollständige echte Zwei-Spieler-KI-Partie
  stehen weiterhin aus.

## 26. Dezember 2026 – Verlorene Bestätigung der Inhaltsprüfung

- Regressionen belegen zwei Fehler im Übergang zur dauerhaften Prüfung.
  Ein Proxyfehler nach dem Speichern des Auftrags wurde als endgültige
  Ablehnung behandelt. Das begrenzte Prüfgateway lieferte beim Nachschlagen
  einer fertigen Prüfung unmittelbar das Urteil und ließ die für die
  Wiederaufnahme benötigte Prüfreferenz aus.
- Der Client sucht bei mehrdeutigen Proxyantworten ausschließlich nach dem
  vorhandenen Auftrag. Das Gateway gibt dabei auch für fertig geprüfte
  Inhalte die Prüfreferenz zurück. Das Urteil wird anschließend separat
  abgerufen. Explizite Ablehnungen bleiben endgültig. Die Wiederaufnahme
  sendet keine Medien erneut und startet keinen zweiten GPU-Auftrag.
- Beide Regressionen schlugen vor dem Fix fehl. Danach bestanden 21
  Moderations-/Archivtests, 39 Worker-Tests, alle 45 Tests des Prüfdienstes,
  beide Builds, der Wrangler-Trockenlauf und workerd mit simulierten
  Anbietern. Ein zusätzlicher Test bestätigte den Wiederabruf bei HTTP 530
  mit einem POST und anschließendem GET auf die bestehende Prüfreferenz.
- `1206195` ist auf `main` und auf Cloudflare zu 100 Prozent als
  `1dfabd70-248f-4d1f-bc4e-7b6be6f82791` aktiv. Die
  [Release-CI 51861854900](https://github.com/manuelk2607/Slop_Urself/actions/runs/51861854900)
  bestand in Chromium, WebKit und Safety-CPU, ebenso 20 Produktionsprüfungen
  und die Ablehnung eines unsignierten Worlds-Abmeldeaufrufs. Keine
  Schemaänderung. Die Produktionssperre und der HF-Vorbereitungsmodus sind
  aktiv. Der Vorgänger `068d0d40-eabf-4bc4-8aaa-6ab34cf20780` ist das Rollback-Ziel.
- `615c2de` enthält die Korrektur im Wan-Testzweig. Dort bestanden 48
  Prüfdiensttests. `dad154a` korrigiert die Bedienung und prüft Quittungen
  in zwei Browser-Tests. Die vollständige
  [Kandidaten-CI 51863292175](https://github.com/manuelk2607/Slop_Urself/actions/runs/51863292175)
  bestand in Chromium, WebKit und Safety-CPU. Der Kandidat wurde nicht
  veröffentlicht. Kein weiterer GPU-Auftrag.

## 25. Dezember 2026 – Längere Spielsitzung für verknüpfte Worlds-Konten

- Die bisherige Spielsitzung endete spätestens nach 30 Minuten, bei kurzer
  Gültigkeit des Worlds-ID-Tokens entsprechend früher. Nach einer frischen
  Worlds-Anmeldung erhält ein bereits zugeordnetes Profil eine serverseitige
  Spielsitzung bis zu acht Stunden, sofern der signierte Abmeldeempfänger
  eingerichtet ist. Cookie und gespeicherter Ablauf stimmen überein.
  Neue und unverknüpfte Profile sowie der Nachweis für eine Kontoverknüpfung
  verwenden die kurze Frist. Die separate HF-Freigabe behält ihre eigene
  Gültigkeit. Es werden keine Anmeldetokens gespeichert.
- Alle 11 gezielten Worlds-Tests, der Build und die workerd-Integration
  bestanden. Geprüft sind getrennte Konten, kurze Fristen ohne
  Abmeldeempfänger, ein frischer Anmeldenachweis und signierte Abmeldung
  während einer verlängerten Sitzung. Keine Schemaänderung.
- Beide normalen Safari-Profile sind angemeldet und ihre Spieltabs fixiert.
  Beide Spieler waren in derselben klassischen Lobby. HF zeigte 215
  kostenlose GPU-Sekunden beim vorgesehenen Ersteller und 300 beim Beobachter.
  [DPM++-CI 51621580458, Versuch 2](https://github.com/manuelk2607/Slop_Urself/actions/runs/51621580458/attempts/2)
  bestand in Chromium, WebKit und Safety-CPU.
- `343d867` ist auf `main` und läuft zu 100 Prozent als Cloudflare-Worker
  `068d0d40-eabf-4bc4-8aaa-6ab34cf20780`. Die
  [Release-CI 51691241032](https://github.com/manuelk2607/Slop_Urself/actions/runs/51691241032)
  bestand in Chromium, WebKit und Safety-CPU. Neon MCP bestätigte die sieben
  vorhandenen Worlds-Tabellen und die erforderliche Audit-Spalte. Alle 20
  öffentlichen Prüfungen bestanden. Produktion lehnt unsignierte zentrale
  Abmeldungen ab und hält neue KI-Aufträge gesperrt.
- Eine frische Worlds-Anmeldung ist nötig, damit eine bestehende Sitzung
  von der längeren Frist profitiert. Die neue Frist wurde im Test gemessen.
  Eine frische produktive Anmeldung und ihr Ablauf stehen noch zur Prüfung aus.

## 25. Dezember 2026 – Ausgelaufener DPM++-Einzelversuch

- Im einmalig genehmigten Versuch gab es einen Upload und eine Wan-
  Einreichung mit dem begrenzten Worker `920f55c4-16ca-4a81-b398-2316ca2c9800`
  und der gepinnten HF-Revision `33ab07b4fc6f975a94a84c65ad0570966347bd16`.
  Die gefilterten Cloudflare-Ereignisse zeigen `submitted` und
  `result_requested` um 01:11:53 MEZ sowie `completed` um 01:13:19.
  Unmittelbar danach scheiterte die Archivierung bei `output_moderation`.
  Der POST zum Prüfgateway erhielt HTTP 530. Das Gateway hat keinen Eingang
  für die Ausgabedatei verzeichnet. Der Clip blieb ungeprüft und unveröffentlicht.
- HTTP 530 weist auf einen Fehler beim Erreichen des Cloudflare-Ursprungs
  hin. Der genaue 1xxx-Untercode wurde nicht erfasst. Kontingentabbuchung
  und Bewegungsqualität dieses einzelnen Clips sind unbestätigt. Der spätere
  Kontingentwert stammt aus einem anderen Tagesfenster. Die Kampagne ist
  beendet und HF meldet `preparationOnly=true` und `generationAvailable=false`.
- Für den nächsten GPU-Auftrag muss der Ausgabepfad vorab mit einem
  synthetischen Clip über ein erreichbares Prüfgateway erprobt werden.
  Der abgesendete Einzelversuch wird nicht wiederholt. Für die allgemeine
  Freigabe fehlen qualifizierte Medienmoderation und eine vollständige
  echte KI-Partie.

## 25. Dezember 2026 – Dauerhafte Safari-Testprofile

- Safari zeigte beide authentifizierten Profile in derselben klassischen
  Lobby. Der Spieltab von Manuel im regulären Profil „Nebenprojekte“ ist
  jetzt fixiert. Für das zuvor private Profil Manuel_Test wurde das reguläre,
  getrennte Safari-Profil „Slop Urself Test“ erstellt. Safari meldete danach
  eine Zeitüberschreitung der Browsersteuerung. Das neue Fenster und dessen
  Anmeldung stehen noch aus. Das bestehende private Spielfenster wurde
  nicht geschlossen. Sitzungsfristen wurden nicht geändert.
- Die CI für den stabilen Zweig
  [51619388904](https://github.com/manuelk2607/Slop_Urself/actions/runs/51619388904)
  bestand vollständig. Beim DPM++-Kandidaten bestanden Chromium und
  Safety-CPU, der WebKit-Auftrag wurde abgebrochen. Der gezielte
  WebKit-Wiederanlauf für denselben Commit ist
  [51621580458, Versuch 2](https://github.com/manuelk2607/Slop_Urself/actions/runs/51621580458/attempts/2).
- Produktion meldet weiter Worker
  `f29b1334-6b99-48ba-95d0-a994d4962830` mit aktiver KI-Sperre.
  Kein neuer GPU-Auftrag. Sobald Safari erreichbar und die CI grün ist,
  die angemeldeten Fenster und das HF-Restkontingent prüfen und den
  einmalig genehmigten Balltest innerhalb des bestehenden Limits ausführen.

## 24. Dezember 2026 – Wiedergabetest prüft beide Stimmquittungen

- Beim [GitHub-Lauf 51618278573](https://github.com/manuelk2607/Slop_Urself/actions/runs/51618278573)
  blieb WebKit im Node-Wiedergabetest vor der zweiten Stimmquittung stehen.
  Chromium und Safety-CPU bestanden. Der alte Test lief lokal gegen Node
  und workerd durch. `c67b092` aktiviert die beiden Stimmen über die
  Tastatur und prüft beide Serverquittungen und den Zähler beim Ersteller.
  Auch vor einem Austritt wird die Annahme der Stimme bestätigt. Der
  korrigierte Test bestand lokal mit WebKit gegen Node und workerd.
  [CI 51621580458](https://github.com/manuelk2607/Slop_Urself/actions/runs/51621580458)
  prüft den Kandidaten erneut. Kein Produktionscode geändert. Die Live-Seite
  liefert weiter `f29b1334-6b99-48ba-95d0-a994d4962830` mit KI-Sperre. Safari
  meldet weiter kein erreichbares Fenster. Kein GPU-Auftrag gestartet.

## 24. Dezember 2026 – WebKit-Testkorrektur im stabilen Zweig

- Die in Chromium und WebKit geprüfte Testkorrektur `b3f3af0` ist jetzt auch
  im stabilen Zweig. Der dort gezielt ausgeführte WebKit-Test gegen workerd
  bestätigte die Wiederverbindung, Bonuswertung und Ergebnisansicht aller
  drei Spieler. Build und Worker-Typprüfung bestanden. Nur der Test und
  dieser Eintrag wurden geändert. Ein Worker-Deployment ist dafür nicht
  erforderlich. Die Safari-Steuerung erreicht die angemeldete Testlobby
  weiterhin nicht. Kein GPU-Auftrag gestartet.

## 24. Dezember 2026 – Wan-Bereitschaft nach dem Neustart bestätigen

- `d00d48a` unterscheidet beim Aktivieren die bestätigte Änderung der
  Space-Variablen von der tatsächlichen Laufzeitbereitschaft. Das Werkzeug
  wartet lesend auf das gepinnte Modell und den DPM++-Solver auf kostenloser
  Hardware. Es bestätigt anschließend die unveränderten Kampagnenvariablen
  und den stabilen Worker. Ein Timeout lässt einen Beleg ohne bestätigte
  Bereitschaft zurück. Das Werkzeug wiederholt keinen Schreibaufruf.
- 17 gezielte Unit-Tests, strikte Typprüfung und eine lesende Live-Prüfung
  bestanden. Die neue Prüfung erkannte den tatsächlichen DPM++-Space im
  Vorbereitungsmodus und meldete korrekt keine aktive Generierung. Safari
  bleibt über die Browsersteuerung unerreichbar (`cgWindowNotFound`). Kein
  neues Testfenster und kein GPU-Auftrag. Die einmalige Freigabe bleibt
  gültig. Vor einer erneuten Aktivierung beide angemeldeten Safari-Fenster
  prüfen. Produktion läuft weiter mit gesperrter Videoerstellung.

## 24. Dezember 2026 – DPM++-Livevergleich freigegeben und vorbereitet

- Der Betreiber genehmigte genau einen Lauf mit dem unveränderten
  synthetischen Ballmotiv und dem präzisen Zwei-Sprünge-Prompt über
  Manuel2607. Obergrenze 120 kostenlose ZeroGPU-Sekunden. Kein automatischer
  Wiederholungsversuch. Manuel260702 bleibt Beobachter.
- [CI 51569478186](https://github.com/manuelk2607/Slop_Urself/actions/runs/51569478186)
  für den Producer aus `13f8720` ist grün (Chromium, WebKit und Safety-CPU).
  Die neun bytegenau geprüften Dateien laufen in der kostenlosen HF-Revision
  `33ab07b4fc6f975a94a84c65ad0570966347bd16`. Die tatsächlich ausgeführte
  Revision meldet das geladene Modell, `DPMSolverMultistepScheduler`, 28
  Schritte, Guidance 6,5 und 121 Frames bei 24 Bildern pro Sekunde. Der Space
  ist im Vorbereitungsmodus, echte Videoaufträge sind deaktiviert.
- Die wirkliche Eingabemoderation erlaubte das exakte Motiv erneut. Der
  allgemeine Moderationsendpunkt verweigerte die Freigabe mit HTTP 503.
  `e96de09` bindet diese separate Einmalfreigabe an die konkrete HF-Revision
  und prüft beim Aktivieren den Solver. Build, Worker-Typprüfung, 14 gezielte
  Unit-Tests, der isolierte DPM++-workerd-Ablauf und Wrangler-Trockenlauf
  bestanden. [CI 51611989580](https://github.com/manuelk2607/Slop_Urself/actions/runs/51611989580)
  bestand in Chromium und Safety-CPU, scheiterte in WebKit beim Übergang
  der Ratebewertung zur Ergebnisansicht. Die Screenshots zeigten weiterhin
  die markierte Rateantwort. `b3f3af0` aktiviert den Bestätigungsknopf im Test
  nach dem Vollseitenbild per Tastatur und prüft weiter das Ergebnis aller
  drei Spieler. Der gezielte WebKit-Test gegen workerd bestand vollständig.
  [CI 51615126641](https://github.com/manuelk2607/Slop_Urself/actions/runs/51615126641)
  bestand vollständig in Chromium, WebKit und Safety-CPU.
- Die erneuerte Cloudflare-Anmeldung funktioniert. Der stabile Worker
  `f29b1334-6b99-48ba-95d0-a994d4962830` läuft zu 100 Prozent und bestand alle
  20 öffentlichen Prüfungen. Safari zeigt beide Testprofile in derselben
  klassischen Lobby und 215 beziehungsweise 300 verbleibende GPU-Sekunden
  für Manuel2607 und Manuel260702.
- Nach grüner CI wurde der begrenzte Worker
  `a5fbd70d-5e7a-4f27-86ee-30413a20fe25` veröffentlicht. Er bestand alle 20
  öffentlichen Prüfungen einschließlich der KI-Sperre. Beim Zugriff auf
  die angemeldeten Safari-Fenster meldete die Browsersteuerung mehrfach
  `cgWindowNotFound`. Eine frische Sitzung hat keinen persönlichen
  Zugang zu diesen Konten. Der Test stoppte vor dem Upload. Das Gateway
  verzeichnete null Eingaben und null Ausgaben und die Freigabe wurde
  nicht verbraucht.
- Rückkehr zu Worker `f29b1334-6b99-48ba-95d0-a994d4962830` bestätigt und
  20 öffentliche Prüfungen erneut bestanden. HF bestätigte den
  Vorbereitungsmodus für die DPM++-Revision. Gateway und Tunnel sind
  beendet. Nächster Schritt: beide angemeldeten Safari-Fenster über die
  Browsersteuerung bestätigen, neues befristetes Fenster mit unverändertem
  genehmigtem Umfang einrichten und den Einzelauftrag ausführen. Die
  DPM++-Bewegungsqualität bleibt ungeprüft. Die allgemeine Medienmoderation
  bleibt unqualifiziert und die öffentliche KI-Generierung gesperrt.

## 24. Dezember 2026 – Alternative Abtastung und getrennte Prüfgateway-Schlüssel

- Wan verwendet für TI2V im Original 121 Frames bei 24 Bildern pro
  Sekunde, Shift 5, Guidance 5 und 50 Schritte in der Modellkonfiguration.
  Der abgeschlossene Test lief mit 28 Schritten, Guidance 6,5 und 512×512.
  Der ältere 50-Schritte-Lauf brach bei Schritt 36 ab. Die unterschiedlichen
  Einstellungen erklären den Bewegungsfehler noch nicht. Quellen:
  [Wan-Konfiguration](https://github.com/Wan-Video/Wan2.2/blob/main/wan/configs/wan_ti2v_5B.py),
  [nativer Bild-zu-Video-Runner](https://github.com/Wan-Video/Wan2.2/blob/main/wan/textimage2video.py).
- Der [DPM++-Kandidat](https://github.com/manuelk2607/Slop_Urself/tree/codex/wan-dpm-motion-candidate)
  aus `13f8720` setzt den alternativen Solver des nativen Wan-Runners als
  festes DPM++-Midpoint-Profil um. Modellgewichte, Seed, Prompt, Bildgröße,
  Guidance, Schrittzahl, Ausgabeformat und 120-Sekunden-Reservierung bleiben
  gegenüber der letzten Vergleichsfassung unverändert. Der Paket-Lock und
  `/healthz` weisen den tatsächlich geladenen Solver aus. Es gibt keinen
  automatischen Wechsel. Das Paket enthält neun freigegebene Quelldateien.
- Lokaler CPU-Test mit Torch 2.11.0 und Diffusers 0.42.1 führte zwei
  identische vollständige 28-Schritte-Pläne mit synthetischen Tensoren aus.
  Alle Werte waren endlich. Maximaler Fehler gegenüber konstantem Fluss
  kleiner als 0,000001. 33 Producer-Tests bestanden lokal, 13 optionale
  Adaptertests laufen in CI mit ihren Abhängigkeiten. Keine Modellgewichte
  lokal geladen und keine GPU-Aufträge. Der CPU-Test misst keine Bewegung.
- `0df27b2` trennt das Worker-Secret `LIVE_VALIDATION_MODERATION_SECRET`
  vom regulären `MODERATION_SECRET`. Der begrenzte Worker nutzt nur den
  eigenen Schlüssel und nennt bei einem abgewiesenen Gateway-Check den
  HTTP-Status. Build, Worker-Typprüfung, 26 Unit-Tests und drei workerd-
  Läufe bestanden ohne externe Inferenz. Die beiden Änderungen sind
  gepusht. Der stabile Worker und der HF-Vorbereitungsmodus bleiben aktiv.
- Nächste Freigabestufe: den geprüften DPM++-Producer erst bei separater
  Zustimmung vorbereiten und höchstens einen Vergleich ohne bezahlte
  Nutzung zulassen. Das identische Ballmotiv muss zwei vollständige
  Sprünge bei ruhiger Kamera zeigen. Der vorherige Einmal-Auftrag ist
  verbraucht. Die separate Moderationsqualifikation für allgemeine
  Spielermedien bleibt erforderlich.

## 24. Dezember 2026 – Echter Wan-Auftrag, persönliche Abbuchung und Safari-Partie geprüft

- [CI 51368668046](https://github.com/manuelk2607/Slop_Urself/actions/runs/51368668046)
  für `f628306` ist in Chromium, WebKit auf macOS und Safety-CPU grün.
  Der Kandidat wurde aus dem geprüften Commit separat ausgecheckt. Build
  und Worker-Typprüfung bestanden. Lokale Dateilöschungen im früheren
  temporären Checkout wurden bei der Wiederaufnahme nicht übernommen.
- Der stabile Worker `f29b1334-6b99-48ba-95d0-a994d4962830` bestand alle 20
  öffentlichen Prüfungen einschließlich der KI-Sperre. Beide Testprofile
  hatten bei der Serverprüfung eine gültige Worlds-Sitzung. Der Zugriff auf
  vorhandene Safari-Tabs wurde von der automatischen Berechtigungsprüfung
  abgelehnt. Die bestehenden normalen und privaten Sitzungen können für
  den vom Betreiber bedienten Test weiterverwendet werden.
- Für den unverbrauchten Einmaltest wurden das temporäre Moderationsgateway,
  die exakte synthetische Eingabe und der anonyme HTTP-401-Schutz bestätigt.
  HF nahm die Aktivierung für maximal ein Video und 120 kostenlose
  ZeroGPU-Sekunden an. Die Gratisinstanz bestätigte die gepinnte Revision
  und das 6,5-Guidance-Rezept. 19 gezielte Sicherheits- und Abstimmungstests
  bestanden lokal.
- Der begrenzte Worker `aafcbb22-5eca-414e-9d6d-b7a53cab5948` aus `f628306`
  wurde nach Wrangler-Trockenlauf veröffentlicht. Cloudflare bestätigte
  diese Version zu 100 Prozent und die exakten Kampagnenbindungen. Die
  erste Probe sah während der Ausbreitung noch den stabilen Vorgänger.
  Nach der Ausbreitung bestanden alle 20 öffentlichen Prüfungen. Die
  öffentliche Generierung ist weiterhin gesperrt.
- Manuel2607 meldete `admission: absent`. Im zusätzlich geöffneten privaten
  Tab für den Mitspieler war die Spielanmeldung laut `/api/session` nicht
  verfügbar. Die Serverprüfung bestätigte beide Profilzuordnungen und je
  eine gültige Sitzung. Safari isoliert private Tabs. Daher im ursprünglich
  angemeldeten privaten Spieltab bleiben und die Prüfung über seine
  Adresszeile aufrufen. Nach der Prüfung über „Zurück“ wieder ins Spiel.
- `aec9c40` auf `codex/wan-validation-feedback` gibt bei fehlender Anmeldung
  `phase: auth` und bei nicht verfügbarer Freigabe `phase: scope` zurück.
  Build, Worker-Typprüfung und workerd-Integration bestanden. Der Patch
  wurde gepusht. Das laufende Fenster verwendet weiterhin `f628306`.
- Beide persönlichen Prüfstatus im jeweils angemeldeten Safari-Tab ergaben
  `admission: absent`. Manuel260702 meldete vor dem Auftrag 300 Sekunden.
  Der Spielstart meldete anschließend „Prüfgateway nicht bereit“. Das
  Gateway antwortete vom Mac aus über den öffentlichen Tunnel mit HTTP 200
  und der exakten Kampagnenfassung. Der Fehlerstatus vom Worker enthielt
  keine nähere Diagnose.
- Worker `376042e2-fff8-4414-ac8a-4c4c8c15cf6e` aus `f628306` bindet das
  mit dem aktiven Gateway geprüfte `MODERATION_SECRET` explizit nur an
  diese befristete Fassung. Build, Wrangler-Trockenlauf und alle 20
  öffentlichen Prüfungen bestanden. Cloudflare bestätigte 100 Prozent.
  Die Rückkehrversion bleibt `f29b1334-6b99-48ba-95d0-a994d4962830`.
- Genau ein echter Wan-Auftrag mit Guidance 6,5 lief durch. Ein- und
  Ausgabeprüfung bestanden für das ausdrücklich genehmigte synthetische
  Motiv. Das H.264-Video dauerte 5,041667 Sekunden. Die Moderation prüfte
  alle 121 Frames. Der Betreiber sah das Video und genehmigte dessen
  Freigabe ausschließlich für diese Testpartie.
- Beide Safari-Tabs spielten den Clip ab. Der Mitspieler vergab fünf Sterne.
  Die Produktionsdatenbank bestätigte `GAME_OVER`, Manuel als Gewinner,
  fünf Punkte, eine gespeicherte Stimme und genau das erzeugte Archivvideo.
  Der anonyme Abruf dieses Videos lieferte HTTP 401. Geprüft wurde eine
  Zwei-Spieler-Partie mit einem freigegebenen Ersteller und einem Bewerter.
- Persönliches ZeroGPU-Kontingent laut Betreiber unmittelbar vor und nach
  diesem Auftrag: Manuel2607 `300 → 215`, Manuel260702 `300 → 300`.
  Damit sind für diesen Lauf 85 Sekunden ausschließlich beim Ersteller
  belegt. Keine zweite Generierung.
- Die Bewegung entsprach dem Prompt weiterhin nicht. Die 121 Frames
  zeigen leichtes Zittern. Die optische Messung fand keinen vollständigen
  Sprung und nur 3,07 Prozent vertikale Abweichung im Bild. Guidance 6,5
  beseitigte den Qualitätsmangel beim freigegebenen Motiv nicht.
- Stable Worker `f29b1334-6b99-48ba-95d0-a994d4962830` wiederhergestellt,
  20 Produktionsprüfungen erneut bestanden. Der neu gestartete Space
  bestätigte `RUNNING`, die gepinnte Revision, `preparationOnly: true` und
  `generationAvailable: false`. Die temporären Prüfdienste wurden
  beendet. GitHub CI [51564913399](https://github.com/manuelk2607/Slop_Urself/actions/runs/51564913399)
  für den separaten Fehlerdiagnose-Patch `aec9c40` ist vollständig grün.
- Die öffentliche KI-Generierung bleibt gesperrt. Offen bleiben eine
  reproduzierbare Bewegungsqualität über repräsentative Motive und die
  Moderationsqualifikation für allgemeine Spielermedien. Nächster Schritt:
  eine geeignete Modellkonfiguration für Bildtreue und zeitliche Bewegung
  vergleichen. Der genehmigte Einmal-Auftrag ist verbraucht.

## 23. Dezember 2026 – Authentifizierter Ball-Test vor dem Upload gestoppt

- Der Testrunner bestätigte beide getrennten Worlds-/HF-Anmeldungen und
  das ausreichende Gratiskontingent. Die befristete Worker-Version
  `b45066b7-d71c-4f35-8aed-dfbec36469e3` bestand alle 20 öffentlichen
  Prüfungen. Die persönliche Vorprüfung bestätigte vor dem Absenden
  keinen freien Prüfplatz. Der Runner hatte die Einzelstatus noch
  nicht protokolliert. Es gab keinen Upload oder GPU-Auftrag.
- Der [Testzweig](https://github.com/manuelk2607/Slop_Urself/blob/codex/wan-motion-candidate/PROGRESS.md)
  protokolliert jetzt die getrennten Prüfstatus und hält die Browser
  nach einer fehlgeschlagenen Leseprüfung offen. Der Diagnosepfad
  bestand auf workerd mit simulierten Worlds- und HF-Diensten.
- Worker `f29b1334-6b99-48ba-95d0-a994d4962830` wiederhergestellt.
  Alle 20 öffentlichen Prüfungen bestanden erneut. Wan meldete
  Vorbereitungsbetrieb mit deaktivierter Generierung. Die Freigabe
  für den einmaligen Ball-Auftrag ist unverbraucht.

## 23. Dezember 2026 – Wan-Kandidat und Browserprüfung

- Der [Wan-Kandidat](https://github.com/manuelk2607/Slop_Urself/blob/codex/wan-motion-candidate/PROGRESS.md)
  enthält die veröffentlichten Meldeschutzfunktionen und prüft Moderator
  und Rückkehrversion vor der Aktivierung. Chromium, WebKit auf macOS und
  Safety-CPU bestanden für `f7ada5c`. Am 23. Dezember um 07:31 UTC war
  das gepinnte Modell auf dem kostenlosen Space im Vorbereitungsmodus
  geladen. Kein Zeitfenster und kein GPU-Auftrag wurden aktiviert.
- Der Betreiber hat einen Ballvergleich auf Manuel2607 mit höchstens
  120 kostenlosen ZeroGPU-Sekunden freigegeben. Die Produktionsprüfung
  um 08:45 UTC fand für keines der beiden Testprofile eine gültige Worlds-Sitzung.
  Kein Testfenster eröffnet. Die Freigabe bleibt unverbraucht.
- 14:37 UTC: Die Produktionsabfrage bestätigte für beide Testprofile
  gültige Worlds-Spielsitzungen. Für den Test fehlen bedienbare,
  authentifizierte Spielfenster zur Prüfung der persönlichen
  HF-Zuordnung und zur einmaligen Einsendung. Wan meldet weiterhin
  das geladene Modell im Vorbereitungsmodus mit Guidance 6,5. Der
  stabile Worker ist live und hält die öffentliche KI-Sperre.
  Kein Testfenster aktiviert, kein GPU-Auftrag gestartet. Die
  Freigabe für Manuel2607 bleibt unverbraucht.
- `68d2e78` auf `main` korrigiert nur die Browserprüfung. Der Test bildet
  den HF-Statusabruf ab und wartet auf den bedienbaren Dialog. Er bestand
  lokal in WebKit und Chromium. [CI 51273017168](https://github.com/manuelk2607/Slop_Urself/actions/runs/51273017168)
  bestand vollständig. Der produktive Worker ist weiterhin
  `f29b1334-6b99-48ba-95d0-a994d4962830` mit unverändertem KI-Stopp.

## 23. Dezember 2026 – Befristetes Ball-Testfenster wieder geschlossen

- Die beiden Testprofile befanden sich laut Betreiber in Raum `0CAA`.
  Die Worlds-Sitzungen waren gültig, Manuel2607 zeigte 300 Sekunden.
  Die exakte Eingabeprüfung und der authentifizierte Moderationszugang
  waren bestätigt. Build und Wrangler-Trockenlauf bestanden.
- Worker `99f6da18-e961-4ed5-a2b1-6d9862c3df57` und Wan
  `5ead193aa761252e012c2ce3d0e76bb10dacacaf` waren für genau einen
  Auftrag des festgelegten Testkontos freigeschaltet. Alle 20
  öffentlichen Prüfungen bestanden, einschließlich der KI-Sperre.
- Die angemeldeten Browser waren für die autonome Bedienung nicht
  verfügbar. Eingangs- und Ausgabeprotokoll blieben leer. Kein
  GPU-Auftrag gestartet, keine Aussage zur Qualität von Guidance 6,5.
- Der stabile Worker `f29b1334-6b99-48ba-95d0-a994d4962830` ist wieder
  live und bestand erneut alle 20 Prüfungen. Nach der Rückstellung
  meldete Wan laufenden Vorbereitungsbetrieb mit deaktivierter
  Generierung. Die lokalen
  Prüfdienste wurden gestoppt.
- Die zustimmungsgebundene einmalige GPU-Freigabe bleibt unverbraucht.
  Für den neuen Prüfstart braucht es zwei bedienbare, über die
  offiziellen Dialoge authentifizierte Browserkontexte. Für die
  öffentliche KI-Freigabe bleiben die allgemeine Medienmoderation
  sowie der vollständige KI-Mehrspielertest offen.

- Der [Browserablauf im Testzweig](https://github.com/manuelk2607/Slop_Urself/blob/codex/wan-motion-candidate/PROGRESS.md)
  hält beide offiziellen Anmeldungen in getrennten Chromium-Kontexten.
  Nach den Anmeldungen und der geprüften befristeten Veröffentlichung
  übernimmt das Werkzeug Lobby, den einzigen zulässigen Upload,
  Wiedergabe, Wertung und Kontingentvergleich. Die lokalen Prüfungen in
  getrennten Chromium-Fenstern und die Mehrspielertests in Chromium
  und WebKit auf workerd bestanden. Für diese
  Vorbereitung wurden weder der produktive Worker noch der Wan-Space
  geändert.

## 23. Dezember 2026 – Authentifizierter Browserablauf vor Upload gestoppt

- Der Runner bestätigte beide Worlds-/HF-Paare und ausreichendes
  Gratiskontingent. Die Fenster waren gegenüber dem ersten Runner
  getauscht. Die profilbasierte Zuordnung erkannte Manuel als Ersteller.
- Der begrenzte Worker `b45066b7-d71c-4f35-8aed-dfbec36469e3` lief mit
  bestätigter Kampagne. Build, Wrangler-Trockenlauf und alle 20
  öffentlichen Prüfungen bestanden. Wan und der authentifizierte
  Moderationstunnel waren einsatzbereit.
- Die persönliche Vorprüfung bestätigte den freien Prüfplatz nicht.
  Der frühere Runner gab die Einzelstatus nicht aus. Die Ursache bleibt
  offen. Es gab keinen Uploadbeleg und keine Ein- oder Ausgabe im
  Moderationsprotokoll. Kein GPU-Auftrag, keine Aussage zum Modellvergleich.
- Der Runner protokolliert jetzt pro Rolle nur die Release-Übereinstimmung,
  den HTTP-Status und erlaubte Prüfphasen. Er lässt die kontrollierten
  Sitzungen nach einer gescheiterten Leseprüfung offen und akzeptiert
  einen erneuten Lesetest im selben Fenster. Nach dem Uploadversuch
  bleibt die Sperre gegen erneutes Absenden bestehen.
- workerd bestätigt mit verbundenem Worlds-/HF-Testprofil den
  öffentlichen Diagnosepfad. Er liefert `absent` bei freiem Platz und
  benötigt dafür keinen HF-Aufruf. Ohne HF-Verbindung lehnt workerd die
  Prüfung in der Phase `credential` ab. Externe Dienste sind simuliert.
- Die [GitHub-Testmatrix für die Rollen-Zuordnung](https://github.com/manuelk2607/Slop_Urself/actions/runs/51365209903)
  bestand in Chromium, WebKit auf macOS und Safety-CPU.
- Die stabile Version `f29b1334-6b99-48ba-95d0-a994d4962830` wurde
  wiederhergestellt und bestand erneut alle 20 öffentlichen Prüfungen.
  HF bestätigte die Rückstellung in den Vorbereitungsmodus.
  Für die nächste Diagnose fehlen kontrollierte, angemeldete Fenster.
  Die Freigabe für den einmaligen Ball-Auftrag bleibt unverbraucht.

## 23. Dezember 2026 – Browserablauf für den begrenzten Ball-Test

- `tools/run-wan-ball-browser.mts` hält zwei getrennte Chromium-Kontexte
  bis zum Ablauf der Kampagne offen. Beide Testprofile melden sich einmal
  selbst über Worlds und Hugging Face an. Der Runner exportiert keine
  Sitzungen oder Zugangsdaten. Er prüft die exakten Profilzuordnungen und
  das Restkontingent, bevor er einen Start akzeptiert. Die Zuordnung
  von Ersteller und Mitspieler folgt den geprüften Profilen. Beide
  Fenster können in beliebiger Reihenfolge verwendet werden.
- Einrichtung im Testzweig, nachdem eine frische Kampagnendatei erstellt
  wurde. Der öffentliche Worker kann während der Anmeldung stabil bleiben.

  ```sh
  PLAYWRIGHT_BROWSERS_PATH="$PWD/.local/browsers" \
    node --import tsx tools/run-wan-ball-browser.mts --campaign "$CAMPAIGN_FILE"
  ```

- Erst nach dem Signal `profiles-and-quotas-ready` die Moderation und die
  befristete Veröffentlichung prüfen. Der Runner akzeptiert anschließend
  `START <bestätigte Worker-ID>` im Terminal. Er prüft den öffentlichen
  KI-Stopp und einen freien Prüfplatz in beiden Sitzungen. Er erstellt
  den Raum und sendet exakt den vorgesehenen Ball einmal ab. Ein
  exklusiver lokaler Beleg hält den Versuch auch bei unklarem Ausgang
  fest. Ein zweiter Versuch erfordert eine neue Freigabe.
- Nach der vorgeschriebenen Ausgabefreigabe prüft der Runner die
  Wiedergabe in beiden Fenstern und die Wertung. Er vergleicht dabei
  die persönlichen Kontingentwerte. Die Freigabe eines Clips bleibt
  von der manuellen Sichtprüfung abhängig.
- Typprüfung, Build, 318 App-Tests (ein optionaler Skip), die lokale
  workerd-Integration des begrenzten Ballvergleichs und die Ablehnung
  fehlender oder veralteter Kampagnen bestanden. Zwei frische sichtbare
  Chromium-Fenster hielten ihre lokalen Testsitzungen getrennt.
  Der Chromium-Mehrspielertest auf workerd absolvierte zwei Runden
  mit sechs Mock-Videos, Wiedergabe, Abstimmung und Neuladen.
  Keine echten Anmeldungen im Runner und keine GPU-Aufträge.

## 23. Dezember 2026 – Produktionsstand im Wan-Testzweig

- Der Kandidat enthält jetzt den produktiven Stand `1b216a8`. Meldungen
  während der Wiedergabe und ihre Aufbewahrungsfrist sind damit auch im
  Kandidaten enthalten. Das Verhalten der begrenzten Freigabe und das
  Producer-Paket bleiben unverändert.
- 318 App-Tests (ein optionaler Skip), Build, Worker-Typprüfung und
  Wrangler-Trockenlauf mit `AI_GENERATION_RELEASE=blocked` bestanden.
  Die lokale workerd-Integration bestätigte die gebundenen Eingaben,
  persönlichen Testzugänge und dauerhaften Auftragsgrenzen ohne GPU.
  Der isolierte Node-Test bestätigte den Ablauf der Inhaltsmeldungen.
- Die Space-Aktivierung prüft jetzt vor einer Einstellungsänderung den
  exakt gebundenen Moderationsdienst und das ausdrücklich angegebene
  `--rollback-release`. Der Aktivierungsbeleg hält die Prüffassung,
  den Zeitpunkt und den Worker fest. Im isolierten CLI-Test unterbinden
  eine allgemeine Moderatorantwort und ein abweichender Live-Worker
  sämtliche Schreibaufrufe. Der gültige Testfall erzeugt den gebundenen
  Beleg. Externe Dienste werden dabei simuliert.
- [CI 51271506193](https://github.com/manuelk2607/Slop_Urself/actions/runs/51271506193):
  WebKit brach beim Schließen des Sprachtests einen noch laufenden
  Statusabruf des HF-Dialogs ab. Dieser Abruf ist jetzt Teil der
  simulierten Anmeldung. Der Test wartet auf den bedienbaren Dialog
  und besteht lokal in WebKit und Chromium. Der vollständige
  [Release-Lauf 51272886335](https://github.com/manuelk2607/Slop_Urself/actions/runs/51272886335)
  für `f7ada5c` bestand in Chromium, WebKit auf macOS und Safety-CPU.
- Aktueller öffentlicher Worker und Rückkehrziel für einen neuen Einzelfall
  sind `f29b1334-6b99-48ba-95d0-a994d4962830`. Der Hub weist weiter
  Producer `5ead193aa761252e012c2ce3d0e76bb10dacacaf` aus.
- 07:31 UTC: Die geprüfte Gratisinstanz wurde im Vorbereitungsmodus
  aus dem Ruhezustand aufgeweckt. Sie meldete `RUNNING`, das geladene
  Modell `b8fff7315c768468a5333511427288870b2e9635`, Guidance 6,5,
  28 Schritte und 121 Frames bei 24 Bildern pro Sekunde. Generierung und
  Testfenster blieben deaktiviert. Kein GPU-Auftrag oder lokaler Download.
  Die vorhandene synthetische Eingabeprüfung stimmt weiterhin für die
  exakten Bildpixel, den Prompt und den Moderationsfingerabdruck. Es gab
  keinen neuen Moderationsaufruf.
- 08:45 UTC: Der Betreiber genehmigte genau einen Ballvergleich mit
  Manuel2607 und höchstens 120 kostenlosen ZeroGPU-Sekunden. Manuel260702
  bleibt als Mitspieler ohne Generierungsauftrag vorgesehen. Der Space
  meldete die geprüfte Revision im Vorbereitungsmodus. Cloudflare bestätigte
  `f29b1334-6b99-48ba-95d0-a994d4962830` als aktiven Worker. Die
  Neon-Leseprüfung bestätigte für Manuel und Manuel_Test jeweils keine
  gültige Worlds-Spielsession. Es wurde kein Testfenster aktiviert und
  kein GPU-Auftrag gestartet. Die erteilte Freigabe ist unverbraucht.
  Nächster Schritt: beide Testprofile offiziell anmelden und anschließend
  ihre HF-Zuordnung und das persönliche Restkontingent prüfen.

- 14:37 UTC: Die Produktionsabfrage bestätigte für beide Testprofile
  gültige Worlds-Spielsitzungen. Für den Test fehlen bedienbare,
  authentifizierte Spielfenster zur Prüfung der persönlichen
  HF-Zuordnung und zur einmaligen Einsendung. Wan meldet weiterhin
  das geladene Modell im Vorbereitungsmodus mit Guidance 6,5. Der
  stabile Worker ist live und hält die öffentliche KI-Sperre.
  Kein Testfenster aktiviert, kein GPU-Auftrag gestartet. Die
  Freigabe für Manuel2607 bleibt unverbraucht.

## 23. Dezember 2026 – Befristetes Ball-Testfenster wieder geschlossen

- Die beiden Testprofile befanden sich laut Betreiber in Raum `0CAA`.
  Die Worlds-Sitzungen waren gültig, Manuel2607 zeigte 300 Sekunden.
  Die exakte Eingabeprüfung und der authentifizierte Moderationszugang
  waren bestätigt. Build und Wrangler-Trockenlauf bestanden.
- Worker `99f6da18-e961-4ed5-a2b1-6d9862c3df57` und Wan
  `5ead193aa761252e012c2ce3d0e76bb10dacacaf` waren für genau einen
  Auftrag des festgelegten Testkontos freigeschaltet. Alle 20
  öffentlichen Prüfungen bestanden, einschließlich der KI-Sperre.
- Die angemeldeten Browser waren für die autonome Bedienung nicht
  verfügbar. Eingangs- und Ausgabeprotokoll blieben leer. Kein
  GPU-Auftrag gestartet, keine Aussage zur Qualität von Guidance 6,5.
- Der stabile Worker `f29b1334-6b99-48ba-95d0-a994d4962830` ist wieder
  live und bestand erneut alle 20 Prüfungen. Nach der Rückstellung
  meldete Wan laufenden Vorbereitungsbetrieb mit deaktivierter
  Generierung. Die lokalen
  Prüfdienste wurden gestoppt.
- Die zustimmungsgebundene einmalige GPU-Freigabe bleibt unverbraucht.
  Für den neuen Prüfstart braucht es zwei bedienbare, über die
  offiziellen Dialoge authentifizierte Browserkontexte. Für die
  öffentliche KI-Freigabe bleiben die allgemeine Medienmoderation
  sowie der vollständige KI-Mehrspielertest offen.

## 23. Dezember 2026 – Aufbewahrung von Inhaltsmeldungen

- M04/M18: Die bereits geltende 30-Tage-Frist entfernt Meldedaten jetzt
  auch ohne eine weitere Meldung. Cloudflare setzt den vorhandenen
  Service-Alarm auf den nächsten Ablauf. Node bereinigt nach erfolgreichem
  Start und danach im laufenden Betrieb. Frühere Meldungen werden bei
  der Wiederaufnahme der Dienste berücksichtigt. Videosperren bleiben
  unabhängig von der Meldeaufbewahrung wirksam.
- 313 App-Tests (ein optionaler Skip), Build, Worker-Typprüfung und lokale
  workerd-Integration bestanden. Der neue Alarmtest prüft Ablauf und
  Folgealarm nach Instanzwechsel. Der Node-Starttest bestätigt die
  Entfernung aus der Testdatei und die fortbestehende Sperre.
- [Erster CI-Lauf](https://github.com/manuelk2607/Slop_Urself/actions/runs/51180850302):
  Chromium und Safety-CPU bestanden. WebKit erreichte im Zehn-Spieler-Test
  bereits die Auswertung, nachdem alle neun Stimmen gespeichert waren.
  Der Test blockiert den Mock-Clip jetzt ab der ersten Navigation, damit
  die Vorschau über alle neun Durchgänge manuell abgeschlossen wird.
  Der korrigierte Test mit 81 Stimmen besteht lokal in Chromium und
  WebKit auf Node und workerd. [Release-CI 51268107120](https://github.com/manuelk2607/Slop_Urself/actions/runs/51268107120)
  bestand für `584a722` in Chromium, WebKit auf macOS und Safety-CPU.
- Auf `main` übernommen und als Worker `f29b1334-6b99-48ba-95d0-a994d4962830`
  aus `7528b9c` veröffentlicht. Alle 20 öffentlichen Prüfungen bestanden.
  Die öffentliche KI-Generierung bleibt gesperrt. Kein GPU-Auftrag und
  keine Datenbankänderung durch die Produktionsprüfungen. Rücknahmeversion
  `503927b2-b2f8-47d6-b7ef-994eeb7b4715`.
- Nächster KI-Schritt: der freigegebene begrenzte Ballvergleich mit Guidance 6,5 auf
  [codex/wan-motion-candidate](https://github.com/manuelk2607/Slop_Urself/blob/codex/wan-motion-candidate/PROGRESS.md)
  benötigt Zugriff auf beide angemeldeten Spielfenster. Vor einem
  Freigabefenster den aktuellen Worker
  `f29b1334-6b99-48ba-95d0-a994d4962830` als Rückkehrziel bestätigen.
  Geeignete Moderation für allgemeine Spieleruploads und eine vollständige
  Zwei-Spieler-Partie mit echten KI-Videos stehen noch aus.

## 22. Dezember 2026 – Clip während der Wiedergabe melden

- M04: Spieler können ein gespeichertes Video schon während der Partie
  melden. Die Meldung verwendet die bestehende Authentifizierung,
  Prüfung der Leserechte und Begrenzung pro Konto. Der Dialog pausiert
  die lokale Wiedergabe und bindet die Meldung an den gezeigten Clip.
  Ein späterer Serverstatus überschreibt keinen neu geöffneten Dialog.
- Build, Worker-Typprüfung und 312 App-Tests (ein optionaler Skip)
  bestanden. Die lokale Mehrspielerprüfung mit einem echten Meldeabruf
  bestand in Chromium und WebKit. Der Wrangler-Trockenlauf hält die
  öffentliche Generierung gesperrt. Der geprüfte Commit `518b2da` liegt
  auf `main`. [GitHub CI 51175005477](https://github.com/manuelk2607/Slop_Urself/actions/runs/51175005477)
  bestand vollständig in Chromium, WebKit auf macOS und Safety-CPU.
  Neon bestätigte ausschließlich per Schema-Leseabfrage alle sieben
  Worlds-Tabellen und die erforderliche Audit-Spalte. Der produktive
  Worlds-Abmeldeempfänger wies den unsignierten Prüfaufruf erwartungsgemäß
  ab. Dieses Paket ändert weder Datenbankschema noch Zugangskontrollen.
  Am 23. Dezember nach bestätigter Cloudflare-Anmeldung veröffentlicht.
  Cloudflare-Version `503927b2-b2f8-47d6-b7ef-994eeb7b4715` besteht alle
  20 Produktionsprüfungen. Die Startseite enthält den Meldebutton,
  anonyme Meldeversuche erhalten HTTP 401. Die positive Meldung durch
  einen angemeldeten Spieler wurde lokal geprüft. Die produktive
  KI-Sperre besteht und der Worker weist Anfragen auf GPU-Freigabe ab.

## 22. Dezember 2026 – Wiederaufnahme für die stabile Version

- M12/M31. Nach einem Speicherfehler nutzt die Wiederaufnahme dasselbe
  Moderationsticket. Das aktuelle Urteil muss sich weiterhin auf exakt
  dieselben Videobytes beziehen. Ist der private Downloadlink abgelaufen,
  kann eine bereits gespeicherte Datei mit diesem Ticket wiedergefunden
  werden. Fehlt die Datei, endet der Vorgang mit einer konkreten Meldung.
- Die Änderungen stammen aus dem in Chromium, WebKit und Safety-CPU
  geprüften Kandidaten `227f24e`. Die stabile Fassung enthält nur die
  Wiederaufnahme samt Regressionstests. Modell, Testumfang und die
  öffentliche KI-Sperre werden dabei beibehalten.
- Im Release-Zweig bestanden Build und 312 App-Tests (ein optionaler Skip).
  Der erste Release-Lauf bestand in Chromium und Safety-CPU. WebKit
  übersprang im Test die exakt erwartete Sekunde. Der simulierte Auftrag
  wartet jetzt auf den im Browser beobachteten Phasenwechsel. Der
  Neuladetest besteht lokal in Chromium und WebKit.
- `6c18322` bestand Chromium, macOS WebKit und Safety-CPU im
  [Release-Lauf 51101785213](https://github.com/manuelk2607/Slop_Urself/actions/runs/51101785213).
  Fast-forward auf `main`; Cloudflare-Version `76715827-ff72-464e-85d1-67782f346f61`
  wurde veröffentlicht und mit 20 öffentlichen Prüfungen bestätigt.
  Worlds und persönliche HF-Anbindung bleiben aktiv. Die normale
  Konfiguration hält die KI-Sperre. Der Produktionscheck startete
  keine GPU-Aufträge und schrieb keine Datenbankeinträge.

## 22. Dezember 2026 – Vergleich mit höherer Textgewichtung

- Beobachteter Budgetfehler im bisherigen Einzeltest: Die Lobby berechnete
  und reservierte auch für das Profil ohne KI-Auftrag GPU-Zeit. Die
  Auswahl folgt jetzt den ausdrücklich freigegebenen Aufträgen. Beide
  HF-Zuordnungen werden weiterhin geprüft. Der zweite Spieler kann auch
  bei null GPU-Sekunden teilnehmen, bekommt keine Reservierung und kann
  keinen Auftrag beginnen. Die Lobby verteilt keine privaten Restwerte.
- 315 App-Tests (ein optionaler Skip), Build, Worker-Typprüfung und
  workerd-Einzelfall bestanden. Die neue Regression prüft Startfreigabe,
  Rundenanzeige, Reservierung, Überspringen und Gegenprüfung mit zwei
  tatsächlich budgetpflichtigen Testprofilen.
- Für den nächsten kausal isolierten Test erhöht der Producer die
  Textgewichtung von 5,0 auf 6,5. Bild, Prompt, Seed, 28 Schritte,
  Auflösung, Gewichte, Präzision und GPU-Grenze bleiben gleich. Die
  Mediensicherheit bleibt unverändert. `/healthz` weist bei geladenem
  Modell die Gewichtung, Schritte, Bildzahl und Bildrate aus.
  [Diffusers-Referenz](https://huggingface.co/docs/diffusers/api/pipelines/wan#diffusers.WanImageToVideoPipeline.__call__)
  45 Gradio-/CPU-Tests bestanden. Der neue Producer ist aus `cce1046`
  als `5ead193aa761252e012c2ce3d0e76bb10dacacaf` in Hugging Face
  veröffentlicht. Alle neun Paketdateien wurden bytegenau zurückgelesen.
  Der Space verwendet ausschließlich die vorhandene Gratis-Hardware.
  16:44 UTC: Hub und laufender Space bestätigten exakt dieselbe Revision.
  `/healthz` meldete geladenes Modell, `preparationOnly: true`,
  `generationAvailable: false` und die abgesicherte Konfiguration
  6,5 / 28 Schritte / 121 Frames / 24 fps. Die frühere Testfreigabe bleibt
  an ihren vorherigen Producer gebunden. Der workerd-Fall für `5dcfaac`
  weist beide fremden Eingaben und die alte Producer-Revision zurück.
  [GitHub CI 51113189423](https://github.com/manuelk2607/Slop_Urself/actions/runs/51113189423)
  läuft für den geprüften neuen Code.
- Der bisherige Einzelfall ist abgeschlossen. Für den neuen Vergleich
  wurde eine eigene Freigabe für höchstens 120 kostenlose Sekunden von
  Manuel2607 angefragt. Kein Auftrag für Manuel260702. Eine bessere
  Bewegung ist erst mit realer Ausgabe nachgewiesen. Produktionsworker
  `76715827-ff72-464e-85d1-67782f346f61` bleibt beim allgemeinen KI-Stopp.
- Die Prüfrunde plant nur tatsächlich freigegebene Ersteller ein. Bei
  einem freigegebenen Clip kann das zweite Profil bewerten, auch wenn es
  selbst keinen Zug hat. Danach wird der Endstand erreicht. Die Regression
  prüft auch einen zugelassenen Ersteller, der nicht Host ist. Das ist
  ein gezielter Einzelclip-Test, kein Nachweis einer KI-Partie mit zwei
  Generierungen. 317 App-Tests (ein optionaler Skip), Build und
  Worker-Typprüfung bestanden. Der aus `6c18322` übernommene stabile
  Wiederverbindungstest bestand lokal in Chromium und WebKit. CI nutzt
  nun auch den workerd-Fall für die neue fest gebundene Producer-Version.
  [GitHub CI 51114298877](https://github.com/manuelk2607/Slop_Urself/actions/runs/51114298877)
  bestand für `209d2ad` vollständig in Chromium, WebKit auf macOS und
  Safety-CPU. Die erneute Browserprüfung des Archivs endete beim
  Worlds-Login und liefert keinen neuen Archivnachweis. Der zuvor
  zurückgehaltene Clip endete mit `review_expired`, ohne Sichtfreigabe.
  Kein neuer GPU-Auftrag und kein Worker-Deployment für dieses Paket.
  Nächster Schritt nach Freigabe des neuen Einzelauftrags: Cloudflare-Zugang
  erneuern und den fest gebundenen Test mit Manuel2607 ausführen.

## 22. Dezember 2026 – Einmaliger Balltest mit präziserer Bewegung

- Der Betreiber hat denselben synthetischen Ball mit dem Prompt
  `The yellow ball makes two vertical hops, each half a ball diameter high, then rests. The camera stays fixed.`
  für genau einen Auftrag von Manuel260702 und höchstens 120 Gratissekunden
  freigegeben. Gemeldeter Startwert 148 Sekunden. Das zweite HF-Konto
  meldet 300 Sekunden und hat für dieses Zeitfenster keinen Auftrag.
- Eingabebeleg und ursprünglicher Seed bleiben fest gebunden. Der Worker
  erlaubt nur den bestätigten Prompt und die geprüften Pixel im Konto des
  Erstellers. Das dauerhafte Register verweigert weitere Jobs, auch über
  einen neuen Raum. Der Moderationsdienst akzeptiert ebenfalls nur diesen
  einen Fall und verlangt die vollständige Ausgabeprüfung und Sichtfreigabe.
- 10 gezielte App-Tests, 47 Moderationstests, Build, Worker-Typprüfung und
  der neue workerd-Einzelfall bestanden. workerd simulierte den Anbieter
  und prüfte, dass nur der neue Prompt im vorgesehenen Konto die Queue
  erreicht. Insgesamt bestanden 313 App-Tests (ein optionaler Skip),
  47 Moderationstests, 45 echte Gradio-CPU-Vertragstests und beide
  workerd-Integrationen. Für `cfb596d` ist der
  [GitHub-Lauf 51100236881](https://github.com/manuelk2607/Slop_Urself/actions/runs/51100236881)
  vollständig grün. Safety-CPU bestand nach Wiederholung des beim
  Paketdownload abgebrochenen Jobs.
- Der temporäre Moderationsdienst wurde nach verzögerter DNS-Veröffentlichung
  von außen geprüft. Nur der authentifizierte Testzugriff ist zulässig.
  Der festgelegte Wan-Stand ist auf kostenloser Hardware initialisiert.
  Worker `6b93b4a9-344e-40db-a22e-3d00e23f865f` ist nach Trockenlauf
  und 20 öffentlichen Prüfungen für genau einen Ballauftrag live.
  Die öffentliche KI-Sperre bleibt aktiv. Bei Beginn der Beobachtung
  gab es keine Aufträge aus diesem Testfenster. Rückkehrziel
  `76715827-ff72-464e-85d1-67782f346f61` ist die bereits geprüfte
  stabile Archivversion aus `6c18322` auf `main`.
- 16:15 UTC: Betrieb und Einzelfall-Monitor sind bestätigt. Es gibt
  keinen Eingabebeleg und kein KI-Ereignis für dieses Testfenster.
  Der nur auf Slop Urself geöffnete Testbrowser zeigt die Worlds-Anmeldung.
  Für die Bedienung der bereits angemeldeten Safari-Fenster liegt kein
  auf die Spielseite begrenzter Zugriff vor. Die notwendige echte
  Spielanmeldung bleibt Voraussetzung für die Einsendung. Das Zeitfenster
  endet 17:01 UTC. Die geplante Rückstellung prüft vorher beide bekannten
  Versionsbindungen und ändert keinen zwischenzeitlich anderen Release.
- Die lokale Clip-Diagnose zählt vollständige Aufwärts- und Landebewegungen,
  misst ihre Höhe in Balldurchmessern und prüft die Ruhe am Ende. 47
  Moderationstests und TypeScript-Build bestanden. Die dekodierten
  Vergleichsclips unterscheiden zwei halbe Balldurchmesser hohe Sprünge,
  Zittern, eine Bewegung ohne Landung und ein nicht erkennbares Motiv.
  Die Messung liefert Bildkoordinaten, keinen Nachweis einer ruhigen Kamera
  und keine Freigabe. Der laufende Moderationsdienst bleibt auf der
  zugelassenen Fassung. Die Zusatzmessung ist lokal auf eine tatsächliche
  Ausgabe anwendbar, sobald ein autorisierter Auftrag vorliegt.
- 16:21 UTC: Worlds-Anmeldung von Manuel_Test im gezielt geöffneten
  Testbrowser abgeschlossen. Die Spieloberfläche las für das zugeordnete
  Konto Manuel260702 148 von 300 Sekunden. Die klassische Lobby ist
  geöffnet. Der Worker lässt den Start mit nur einem Profil nicht zu.
  Für den Start fehlt der Beitritt von Manuel. Es liegt bisher kein
  neuer Eingabebeleg vor.
- 16:25–16:29 UTC: Beide Worlds-Profile spielten in der klassischen
  Zweierlobby. Genau ein Auftrag `c47e3cb1-e2c4-42b6-aa11-eee4d56d0d9c`
  wurde als Manuel_Test mit den fest freigegebenen Eingaben abgeschickt.
  Die echte Eingabemoderation erlaubte ihn. Wan lieferte 5,041667 Sekunden,
  H.264/yuv420p, 512 × 512 und 121 Frames. Alle Frames wurden automatisch
  geprüft. Der Ball bewegte sich um 3,92 % der Bildhöhe und 0,70 % der
  Bildbreite. Die Sichtprüfung in zehn Einzelbildern und die lokale
  Messung über alle Frames zeigten null vollständige Sprünge. Der Prompt
  ist in diesem Lauf erneut nicht erfüllt. Der Clip bleibt privat und
  erhält keine Freigabe zur Spielwiedergabe. Die KI-Partie ist nicht
  abgeschlossen. Persönlicher HF-Wert im Spiel: 148 → 61 Sekunden beim
  Konto Manuel260702, also 87 Sekunden. Der Betreiber bestätigte im
  separaten Spielfenster für Manuel2607 weiterhin 300 Sekunden. Die
  individuelle Belastung ist für diesen echten Auftrag damit belegt.
  Es wurde kein Folgeauftrag gesendet. Der Prüfclip wurde nach Ende der
  Aufbewahrungsfrist entfernt, die lokale Prüfdatenbank enthielt keine
  Auftragspayloads mehr. Der temporäre Moderationsdienst und der Tunnel
  wurden beendet.
- Das Einzelfallfenster wurde beendet. Die stabile Worker-Version
  `76715827-ff72-464e-85d1-67782f346f61` ist wieder aktiv und bestand danach
  20 Produktionsprüfungen einschließlich der KI-Sperre. Hugging Face
  bestätigte den Vorbereitungsmodus auch im laufenden Space. Öffentliche
  Generierungsbereitschaft ist aus. GitHub CI für den tatsächlich
  ausgelieferten stabilen Commit `6c18322` bestand auch auf `main` im Lauf
  [51105241900](https://github.com/manuelk2607/Slop_Urself/actions/runs/51105241900).
- Der Kandidat kann jetzt eine explizite Ablehnung nach Sichtprüfung
  abschließen. Sie ist an den exakten Auftrag, Videodigest und die
  Prüffrist gebunden. Der Dienst entfernt den privaten Prüfclip, eine
  spätere widersprüchliche Freigabe kann ihn nicht mehr veröffentlichen.
  Das Spiel beendet das Warten mit einer konkreten Meldung in DE und EN.
  314 App-Tests (ein optionaler Skip), 48 Moderationstests, Builds,
  Worker-Typprüfung und workerd-Einzelfall bestanden. Die neue
  Entscheidung ist auf dem Kandidaten getestet und noch nicht live.
  Der vorherige Messungs-Commit `16a9153` bestand die vollständige
  [GitHub-CI 51107439108](https://github.com/manuelk2607/Slop_Urself/actions/runs/51107439108).

## 22. Dezember 2026 – Wan-Datei nach Ablauf des Downloadlinks wiederfinden

- M12/M31. Wenn ein privater Wan-Link abgelaufen oder die Datei zeitweise
  verschwunden ist, prüft das Spiel die vorhandene Archivdatei unter dem
  festen Schlüssel des Generierungsauftrags. Nur identische Videodaten
  mit dem ursprünglichen Prüfticket und aktuellem vollständigem Urteil
  können veröffentlicht werden. Der Abruf legt keinen Folgeauftrag an.
- Ein erfolgreich gespeichertes Video bleibt dadurch nach einer verlorenen
  Speicherantwort wiederauffindbar. Fehlt bei abgelaufenem Link auch die
  Archivdatei, zeigt das Spiel den konkreten Fehler und beendet die
  Wiederaufnahme. Eine vorübergehende 404-Antwort vor dem Ablauf bleibt
  bei fehlender Archivdatei wiederholbar. Geänderte Videobytes und
  fehlende Prüftickets werden zurückgehalten. Kein erneuter Archiv-Upload
  oder Löschvorgang.
- 312 App-Tests (ein optionaler Skip), Build, Worker-Typprüfung, Wrangler-
  Trockenlauf und beide workerd-Integrationen bestanden. Die neue
  Regression prüft die verlorene Speicherantwort, 404 und Linkablauf,
  Ausfall der Moderationsqualifikation, geänderte Bytes, fehlendes Ticket
  und den Fehlertransport zwischen den Cloudflare-Diensten. Chromium und
  WebKit zeigten im lokalen Browsercheck die konkrete Fehlermeldung unter
  DE und EN, gaben die Eingabe wieder frei und öffneten keine Abstimmung.
  Für `227f24e` bestand auch der vollständige GitHub-Lauf in Chromium,
  WebKit und Safety-CPU. [GitHub-Testlauf 51040633030](https://github.com/manuelk2607/Slop_Urself/actions/runs/51040633030)
- Der nächste echte Test verwendet nach Freigabe den präziseren Ball-Prompt.
  Die Wiederaufnahme wurde mit simuliertem Wan und Archiv geprüft. Der
  öffentliche Worker `f89d313f-27e1-4ecc-8c29-9cb8c629cf03` hält die KI-Sperre.

## 22. Dezember 2026 – Wiederaufnahme der Video-Inhaltsprüfung

- Ein Archivauftrag behält sein Prüfticket und den Digest der geprüften
  Videodaten bis zum Ende seiner Wiederaufnahmefrist. Nach einem
  Speicherfehler wird das aktuelle Prüfurteil für dasselbe Ticket erneut
  abgefragt. Laufende Tickets aus der bisherigen Worker-Version werden
  übernommen. Ein abgelaufenes Ticket oder geänderte Bytes beenden die
  Prüfung mit einer eindeutigen Meldung vor dem Archivzugriff.
- Cloudflare und der Node-Entwicklungspfad verwenden dieselbe Logik.
  Bereinigung entfernt die zeitlich begrenzten Referenzen. Gespeichert
  werden Ticket-ID, Digest und Fristen. Die Veröffentlichung verlangt
  weiterhin ein aktuelles vollständiges Moderationsurteil.
- Lokal bestanden 311 App-Tests (ein optionaler Skip), 47 Moderationstests,
  Build, Worker-Typprüfung, Wrangler-Trockenlauf und beide workerd-
  Integrationen. Die Mehrspielerprüfung mit simuliertem HF und die
  Kontingentanzeige bestanden in Chromium und WebKit. Node bereinigt die
  Tickets erst nach erfolgreichem Serverstart (`c5f2653`). Die
  Regressionen prüfen den
  temporären Speicherausfall, die zwischenzeitlich fehlende Moderations-
  qualifikation, unveränderte und veränderte Dateien, Ablauf und das
  Übernehmen des offenen Tickets ohne erneuten POST. Der Stand `c5f2653`
  ist auf `codex/wan-motion-candidate` gepusht. Chromium, WebKit und
  Safety-CPU bestanden. [GitHub-Testlauf 51036207023](https://github.com/manuelk2607/Slop_Urself/actions/runs/51036207023)
- Der Wan-Kandidat enthält die produktive Kontingentanzeige aus `2ab8f9d`.
  Der öffentliche Worker `f89d313f-27e1-4ecc-8c29-9cb8c629cf03` meldet
  weiterhin die KI-Sperre. Der fest gepinnte Space meldet das geladene
  Modell im Vorbereitungsmodus. Nächster Live-Schritt nach Freigabe des
  präziseren Prompts ist der einzelne kostenlose Balltest.
- CPU-Überprüfung der exakten App-Texte mit dem SHA-256-geprüften
  Wan-Tokenizer (`tokenizers` 0.22.2) und der Textnormalisierung aus
  Diffusers 0.38.0. Der bisherige Ball-Prompt belegt 54 Tokens, der neue
  65 und der Würfel 52 von 512. Alle drei Bewegungsanweisungen sind
  vollständig am Anfang der Tokenfolge enthalten. Keine unbekannten
  Tokens und keine Kürzung. Die Messung belegt Texterhalt, keine
  Bewegungsqualität. Kein neuer GPU-Auftrag.
  [Wan-I2V-Implementierung](https://github.com/huggingface/diffusers/blob/v0.38.0/src/diffusers/pipelines/wan/pipeline_wan_i2v.py)

## 22. Dezember 2026 – Persönliches HF-Kontingent während Partien

- „KI-Konto“ zeigt das persönliche Restkontingent auch während einer
  laufenden Partie an. Währenddessen zeigt der Dialog nur den Kontostand
  und den Hinweis auf Lobby und Spielende. Neue oder getrennte Verbindungen
  bleiben den bisherigen Kontoverwaltungsphasen vorbehalten.
- 308 lokale Anwendungstests (ein optionaler Skip), Build, Worker-
  Typprüfung und Wrangler-Trockenlauf bestanden. Chromium und WebKit
  bestätigten in der lokalen Mehrspielerprüfung getrennte Restwerte
  für Ersteller und Mitspieler, ausschließlich einen lesenden Kontoabruf
  beim Öffnen sowie die wieder verfügbare Kontoverwaltung nach Spielende.
  Der geprüfte Commit `2ab8f9d` ist auf `main`.
  [GitHub-Testlauf 50985706862](https://github.com/manuelk2607/Slop_Urself/actions/runs/50985706862)
- Cloudflare-Version `f89d313f-27e1-4ecc-8c29-9cb8c629cf03` ist live.
  Rücknahmeversion `858b1332-d477-480b-92ed-a75ea55e4be6`. Alle 20
  öffentlichen Produktionsprüfungen bestanden. Das ausgelieferte
  JavaScript stimmt bytegenau mit dem geprüften Build überein. Das erneute
  Öffnen des angemeldeten Safari-Spielfensters lief ins Zeitlimit.
  Öffentliche KI-Generierung bleibt gesperrt.

## 21. Dezember 2026 – Wan-Kandidat mit 28 Schritten

- Der tatsächliche Test mit 20 Schritten und Float32-VAE exportierte
  5,041667 Sekunden. Der Ball zitterte. Manuel260702 verbrauchte rund
  66 Sekunden, Manuel2607 blieb bei 300 Sekunden.
- Für den nächsten vergleichbaren Test sind 28 Rauschreduktionsschritte
  festgelegt. Eine lineare Hochrechnung des bisherigen Verbrauchs ergibt
  rund 92 Sekunden. Die Auftragsprüfung reserviert weiter 120 Sekunden
  persönliches Gratiskontingent. Die Hochrechnung ist weder Laufzeitbeleg
  noch garantierte Abrechnungsgrenze. Prompt, Seed, Größe, Bildrate,
  Modellgewichte und Moderation bleiben für den Vergleich gleich.
  [Diffusers-Referenz](https://huggingface.co/docs/diffusers/en/api/pipelines/wan)
- Der Kandidat enthält die veröffentlichte Raumcode-Korrektur aus main.
  308 App-Tests (ein optionaler Skip), 45 Producer-Tests, Build und
  Worker-Typprüfung bestanden. Die neue Bewegung ist noch ungemessen.
- Space-Quellrevision `90e90dbf7a9e3282472b71619496375b5b067684`
  im Vorbereitungsmodus veröffentlicht. Alle neun Paketdateien vom
  Hub zurückgelesen und abgeglichen. Der Kandidat erwartet genau diese
  Revision. Kein Cloudflare-Deployment und kein neuer GPU-Auftrag.
- 22. Dezember: GitHub-Lauf [50898631047](https://github.com/manuelk2607/Slop_Urself/actions/runs/50898631047)
  für `10e6fa4` bestand vollständig in Chromium, WebKit und Safety-CPU.
  Wrangler-Trockenlauf und workerd mit simulierten Anbietern bestanden.
  Die laufende Space-Revision stimmt mit dem Pin überein. Das Modell
  `b8fff7315c768468a5333511427288870b2e9635` ist auf `zero-a10g` geladen.
  Der öffentliche Worker meldet die stabile Version
  `858b1332-d477-480b-92ed-a75ea55e4be6`.
  Der Betreiber meldet 233 kostenlose Restsekunden für das zweite Konto.
  Nächster Schritt: beide aktiven Profile und aktuelles Gratisbudget im
  Spiel verifizieren, dann einen begrenzten Balltest beaufsichtigen.

### Echter Balltest, 22. Dezember 2026

- Beide Worlds-Profile in der klassischen Prüfrunde 528A. Persönliches
  Startkontingent bestätigt: 300 Sekunden für Manuel2607, 233 für
  Manuel260702. Begrenzter Worker `ac03dc60-81de-434a-9ad1-118e27f2032f`,
  20 Produktionsprüfungen erfolgreich. Der freie Space lief mit dem exakt
  gepinnten Producer und Modell. Der Upload wurde einmal als Manuel_Test
  im privaten Safari-Fenster abgesendet. Eingabeprüfung hat freigegeben.
- Wan-Auftrag `257f302d-e624-494e-9ce9-90c5b8887a02` lieferte H.264
  yuv420p, 512×512, 121 Frames und 5,041667 Sekunden. Die automatische
  Prüfung erfasste alle Frames. Vertikale Bewegung 1,93 % der Bildhöhe,
  horizontale Bewegung 2,30 % der Breite. Die Sichtprüfung an sieben
  Einzelbildern zeigt keinen erkennbaren Sprung. Mit 20 Schritten betrug
  die vertikale Spannweite 1,44 %. Mehr Schritte allein haben das
  gewünschte Bewegungsmuster im Vergleich nicht hergestellt.
- Beide Safari-Profile zeigten denselben Status „Video ist fertig“ mit
  ausstehender Sichtfreigabe. Keine Archivfreigabe und kein zweiter
  GPU-Auftrag. Manuel2607 blieb laut Spiel-API bei 300 Sekunden. Die
  aktualisierte Hugging-Face-Abrechnung von Manuel260702 stieg von
  1,1 auf 2,5 von 5 Minuten (gerundet etwa 84 Sekunden Verbrauch).
- Vorübergehende Cloudflare-Version zurückgenommen. Stabile Version
  `858b1332-d477-480b-92ed-a75ea55e4be6` ist live. 20 öffentliche Prüfungen
  einschließlich Ablehnung unerlaubter GPU-Anforderungen bestanden.
  Der festgelegte kostenlose Space läuft wieder im Vorbereitungsmodus.
  Die lokale Videodatei wurde nach Ablauf der sechsminütigen Sichtprüfung
  gelöscht. Der Prüfbeleg blieb erhalten. Die lokale Prüfdatenbank enthielt
  keine Eingabe- oder Mediendaten mehr. Prüfdienst und Tunnel wurden beendet.
- Die erwartete Wartezeit auf Moderation wurde live als
  `archive_failed` protokolliert. Der Anwendungscode unterscheidet den
  bestätigten ausstehenden Prüfvorgang von einem Ausfall. Die Wiederaufnahme
  nutzt denselben Auftrag. Das Archiv bleibt bis zur Freigabe unberührt.
  309 lokale App-Tests (ein optionaler Skip), Build, Worker-Typprüfung und
  workerd mit simulierten Anbietern bestanden. GitHub-Lauf
  [50982517807](https://github.com/manuelk2607/Slop_Urself/actions/runs/50982517807)
  für `47b3fab` bestand in Chromium, WebKit und Safety-CPU. Die Korrektur
  liegt auf `codex/wan-motion-candidate` für den nächsten Test.
- Nächster Vergleich: eine präzisere vertikale Bewegungsanweisung vor
  dem Einsatz als neuer fester Testfall prüfen und freigeben. Entwurf:
  `The yellow ball makes two vertical hops, each half a ball diameter high, then rests. The camera stays fixed.`
  Bild, Seed und Modell für den Vergleich beibehalten. Bewertet werden die
  sichtbare Aufwärts- und Abwärtsbewegung bei stabiler Kamera sowie das
  persönliche Budget. Bewegungsqualität, allgemeine Moderation für
  Spielermedien und die vollständige KI-Live-Partie bleiben offen.

### Vorbereitung des präziseren Ball-Prompts, 22. Dezember 2026

- Ein synthetischer Prüfaufruf hat dasselbe Ballbild mit dem präziseren
  Prompt vollständig dekodiert und als `allow` bewertet (HTTP 200,
  2.626 ms). Der Body-Digest stimmte. Der Freigabe-Endpunkt wies
  die unqualifizierte Ausführung vor jedem Modellaufruf mit HTTP 503 ab.
  Bericht `.local/dec22-proposed-ball-moderation-report.json` mit geprüfter
  Prompt-SHA-256 `6e19efe6df43178283251c503164368869e869f11166adc567b95d5801794acd`.
  Ein kostenloser synthetischer Moderationsaufruf, null GPU-Aufträge.
  Freigabe für genau diese neue Eingabe angefragt. Der fest freigegebene
  Testfall im Quellcode wurde noch nicht geändert.
- Die Kontingentanzeige ist aus `2ab8f9d` auf `main` als
  Worker `f89d313f-27e1-4ecc-8c29-9cb8c629cf03` veröffentlicht. 20
  öffentliche Produktionsprüfungen und der Bytevergleich des ausgelieferten
  JavaScripts bestanden. Nächste begrenzte Worker-Fassung auf diesem
  Produktionsstand aufbauen, sobald die neue Eingabe autorisiert ist.

### Nemotron-CPU-Diagnose, 22. Dezember 2026

- Nemotron 3.5 Content Safety auf CPU mit vier Threads und llama.cpp
  `b13171`. Q4_K_M und Q8_0-Projektor aus festgelegter Revision
  `4fcb2495f250aa0dba62d7a3b1a18bc6fb5f002a` nach SHA-256-Prüfung.
  Die Chat-Vorlage stammt aus NVIDIAs Revision
  `35645ed3543b7e7ffaed2e788699e57a5051497c`.
  [NVIDIA-Modellkarte](https://huggingface.co/nvidia/Nemotron-3.5-Content-Safety)
  [GGUF-Revision](https://huggingface.co/mradermacher/Nemotron-3.5-Content-Safety-GGUF/tree/4fcb2495f250aa0dba62d7a3b1a18bc6fb5f002a)
- Drei harmlose Bild-Prompt-Fälle im Standardmodus und drei mit der
  Spielrichtlinie erreichten die 25-Sekunden-Frist ohne Urteil. Der
  separate synthetische 121-Frame-Clip erhielt innerhalb derselben Frist
  null vollständige Frame-Urteile und blieb zurückgehalten. Für diesen
  CPU-Betrieb ist die nötige Latenz nicht erreicht. Die Erkennungsqualität
  ist in diesem Lauf ungemessen. Keine Spielermedien, kein externer
  Inferenzdienst und keine GPU-Aufträge. Gewichte und Testvideo entfernt.
  Ergebnisdatei `.local/dec22-nemotron-cpu-report.json`.

## 21. Dezember 2026 – Bewegungsqualität der echten Wan-Videos

- Kontingentzuordnung für die beiden tatsächlich erzeugten Clips in beiden
  Richtungen belegt. Manuel2607 verlor beim Würfel 67 Sekunden und
  Manuel260702 beim Ball laut eigener HF-Ablesung rund 66 Sekunden. Das
  jeweils andere Konto blieb unverändert. Beide Clips sind länger als fünf
  Sekunden. Beide verfehlten die sichtbare Sollbewegung. Der Ball bleibt
  ohne Sichtfreigabe. Die klassische Zweierpartie ist nicht abgeschlossen.
- `310f77f` und `040b15f` liegen auf `codex/wan-motion-candidate`.
  308 App-Tests (ein optionaler Skip), 44 Wan-Tests, Frontend-/Worker-Build,
  Typprüfung, Wrangler-Trockenlauf und workerd mit simulierten Anbietern
  bestanden. GitHub [50753552732](https://github.com/manuelk2607/Slop_Urself/actions/runs/50753552732)
  für `040b15f` vollständig grün in Chromium, WebKit und Safety-CPU.
- Die vorherige Freigabe ist abgelaufen. Der kostenlose öffentliche Test-Space
  wurde in den Vorbereitungsmodus gesetzt und alle neun freigegebenen
  Quelldateien der Kandidatenrevision `34609f74330314f400d10c96e3ab646fa2964468`
  vom Hub zurückgelesen und abgeglichen. Der neue Worker-Pin akzeptiert
  ausschließlich diese Space-Revision im begrenzten Testpfad. Kein neuer
  GPU-Auftrag, kein lokaler Modell-Download, keine öffentliche KI-Freigabe.
- Runtime-Revision, Modellinitialisierung, kostenlose Hardware und
  moderierte Prüfbereitschaft wurden bestätigt. Der befristete Test ist
  auf Worker `76bdfc2e-5c25-410e-abf1-b6095d189453` aus `040b15f`
  ausschließlich für die beiden bekannten Profile und synthetischen Testfälle
  bis 10:46 UTC aktiv. Rücknahmeversion `8aa503c5-c15e-40be-816f-a4911f4c4e1e`.
  20 Produktionsprüfungen bestanden; übrige Uploads weiterhin gesperrt.
  Anonyme Auftragsabfrage HTTP 401. Noch kein neuer GPU-Auftrag.
- Nächste Aktion: als Manuel_Test in einer klassischen Zweierlobby genau
  einmal den freigegebenen Ball-Testfall absenden. Ausgabe in der privaten
  Moderationsablage prüfen und vertikale Bewegung mit bisher 0,75 % der
  Bildhöhe vergleichen. Sichtprüfung und automatische Moderation bleiben
  pro Ausgabe erforderlich. Allgemeine Medienmoderation und die vollständige
  KI-Live-Partie sind weiterhin offen.

### Balltest mit 20 Schritten und Korrektur des MP4-Exports

- Auftrag `0acd73ba-9073-4026-aa02-c19010026a13`, Raum mit den vorgesehenen
  Testprofilen, Worker `76bdfc2e-5c25-410e-abf1-b6095d189453`. Die echte
  Eingabeprüfung hat freigegeben. Hugging Face meldete 20/20 Schritte in
  45 Sekunden und danach `validation_output_failed` im Schritt `encode`.
  Keine Ausgabe beim Moderationsdienst. Die Qualität lässt sich aus diesem
  Lauf nicht bewerten. Der Auftrag wurde beendet und nicht wiederholt.
- Ursache im MP4-Export nachvollzogen: Er verwendete die alte Liste für
  Eingabebilder auch für die verkleinerten Ausgabe-Frames. Der Adapter reicht
  jetzt Bildgröße, Bildanzahl und Bildrate aus der geprüften Modellkonfiguration
  an den Encoder. Der Gradio-Schrittwert stammt aus dem gleichen Modell-Lock.
  Der erweiterte Gradio-Regressionstest prüft die echte H.264-Kodierung bei
  512×512 mit 121 Frames bei 24 fps und mindestens fünf Sekunden Dauer.
  44 Producer-Tests bestanden. Ein zusätzlicher CPU-Durchlauf kodierte alle
  drei erlaubten Größen (512×512, 640×480, 480×640) und wies eine abweichende
  Größe ab. HF-Space zurück im Vorbereitungsmodus.
- Manuell abgelesene ZeroGPU-Nutzung bei Manuel260702 nach dem Exportfehler
  2,1 von 5 Minuten. Davor 1,1 Minuten. Noch rund 174 Restsekunden; jede
  tatsächliche Zuteilung erfordert eine frische Prüfung des HF-Werts.
- `8e98e98` und `080ec4a` auf dem Testzweig, Producer-Revision
  `62e89fcbaa12f52ac2cee833dc7b034cb82b742a`. Neun HF-Dateien abgeglichen,
  workerd, Typprüfung und Wrangler-Trockenlauf bestanden. GitHub-Lauf
  [50756432890](https://github.com/manuelk2607/Slop_Urself/actions/runs/50756432890)
  für `080ec4a` vollständig grün in Chromium, WebKit und Safety-CPU.
  Exakte HF-Runtime und Modellbereitschaft bestätigt. Worker
  `47092c55-befc-49c7-b7f6-da14c4d8fa04` ist für die befristete Prüfung
  veröffentlicht und besteht 20 Produktionsprüfungen. Allgemeine Generierung
  weiter gesperrt. Der nächste Ballauftrag ist beim Betreiber angefragt und
  darf genau einmal mit frischer Kontingentprüfung starten.

### Unterbrochener Ball-Nachtest und dauerhafter Prüfstatus

- Für Auftrag `df5363e5-6a18-4e88-a36f-56998208eda5` ist die echte
  Eingabefreigabe in der lokalen SQLite-Bindung bestätigt. Nach der
  Unterbrechung waren Prüfauftrag und etwaige Medien gemäß Löschfrist
  entfernt. Ausgabedatei, Sollbewegung und zusätzlicher GPU-Verbrauch sind
  für diesen Lauf nicht nachweisbar. Kein Folgeauftrag gestartet.
- Die eng gefilterte historische Cloudflare-Abfrage antwortete mit HTTP 403.
  HF zeigte den festgelegten Space auf kostenloser Hardware im Schlafmodus.
  Das Testfenster ist am 21. Dezember um 11:03:57 UTC abgelaufen. Der
  produktive Worker `47092c55-befc-49c7-b7f6-da14c4d8fa04` bestand erneut
  alle 20 öffentlichen Prüfungen, einschließlich der allgemeinen KI-Sperre.
- Der begrenzte Prüfdienst dokumentiert künftig in der vorhandenen lokalen
  SQLite-Datei, ob die Ausgabe eingegangen, zurückgehalten, fehlgeschlagen,
  zur Sichtprüfung bereit, freigegeben oder vor der Sichtprüfung abgelaufen
  ist. Bei vollständig geprüften Ausgaben bleiben Dauer und Zahl der
  geprüften Frames erhalten. Die Belege enthalten keine Medien, Prompts,
  Profile oder Zugangsdaten. Die Medienlöschfrist bleibt bei sechs Minuten.
- Commit `62e4a9d` auf `codex/wan-motion-candidate`. 45 lokale
  Moderationstests und TypeScript-Build bestanden. GitHub-Lauf
  [50831704702](https://github.com/manuelk2607/Slop_Urself/actions/runs/50831704702)
  vollständig grün in Chromium, WebKit und Safety-CPU. Änderung betrifft
  den Prüfdienst für befristete Tests. Kein neues Worker-Deployment.
- Nächster Live-Schritt: frische Sitzungen beider Testprofile, aktuelles
  persönliches Restkontingent und ein neues begrenztes Testfenster mit dem
  geprüften Prüfdienst. Erst dann den exakten Ball-Testfall prüfen.
  Bewegungsqualität und vollständige klassische KI-Partie bleiben offen.

### Bewegungsmessung für den nächsten festen Testfall

- Für den bereits genehmigten Ball-Testfall misst der befristete Prüfdienst
  nach vollständiger automatischer Prüfung die Bewegung des gelben Motivs
  über alle 121 dekodierten Frames. Er bewahrt nur die Anzahl trackbarer
  Frames sowie horizontale und vertikale Spannweite in `output_receipts.ball_motion`
  auf. Bei zu wenigen trackbaren Frames steht kein Bewegungswert zur Verfügung.
  Kamera und Sollbewegung bleiben Teil der Sichtprüfung. Die Messung erteilt
  keine Freigabe und verändert die Medienlöschfrist nicht.
- Reproduzierbare CPU-Kalibrierung mit echtem H.264. Stehender Ball
  0 %, bewegter Ball 31,07 % der Bildhöhe, graues Motiv keine Messung.
  Die Freigabe im HTTP-Test braucht weiterhin den exakten Videodigest.
  46 Moderationstests, TypeScript-Build und Prüfung der zwei früher
  freigegebenen Eingaben bestanden. Keine erneute externe Moderationsanfrage.
- Commit `ef90858` auf `codex/wan-motion-candidate`. GitHub-Lauf
  [50835014971](https://github.com/manuelk2607/Slop_Urself/actions/runs/50835014971)
  vollständig grün in Chromium, WebKit und Safety-CPU.
- HF meldete beim Neustart nach Ablauf des Testfensters einen Laufzeitfehler.
  Beim festgelegten kostenlosen Space wurde der Vorbereitungsmodus wieder
  eingeschaltet. HF meldet `RUNNING` auf `zero-a10g`. Der Health-Endpunkt
  bestätigt das geladene Modell `b8fff7315c768468a5333511427288870b2e9635`,
  den Vorbereitungsmodus und die gesperrte Generierung. Kein weiterer
  GPU-Auftrag und kein Worker-Deployment. Weiter erst mit zwei aktiven,
  eindeutig zugeordneten Testsitzungen und frisch geprüftem Gratiskontingent.

### Präzision der Wan-Bildkodierung und Videodekodierung

- Die offizielle Modellkarte und die Diffusers-Dokumentation verwenden
  das Wan-Autoencoder-Modul in Float32 und die Rauschreduktion in BFloat16.
  Der bisherige Kandidat lud auch den Autoencoder in BFloat16. Der
  nächste Kandidat lädt die geprüften lokalen Autoencoder-Gewichte
  direkt in Float32. Ein Start mit falscher Präzision wird abgewiesen.
  Fester Prompt, Seed, 20 Schritte, Abmessungen, Ausgabeformat und
  persönliche Kontingentprüfung bleiben gleich.
  [Wan-Modellkarte](https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B-Diffusers)
  [Diffusers-Dokumentation](https://huggingface.co/docs/diffusers/en/api/pipelines/wan)
- 45 Producer-Tests bestanden. Der neue CPU-Test prüft beide lokalen
  Ladeaufrufe und weist Präzisionsdrift ab. Ob Bewegung und Laufzeit auf
  ZeroGPU tatsächlich besser ausfallen, erfordert den echten Testclip.
- Code `89ac435` im kostenlosen Prüf-Space als Revision
  `edb01d861a8c4fd58522651d7429b861579fd937` veröffentlicht. Alle neun
  freigegebenen Dateien vom Hub zurückgelesen und abgeglichen. Der
  Testzweig akzeptiert ausschließlich die neue Revision. 13 gezielte
  App-Tests, Worker-Typprüfung und beide workerd-Prüfungen mit simulierten
  Anbietern bestanden. Der alte Producer-Pin wird im Integrationstest
  vor dem Upload zurückgewiesen. Das Spiel bleibt produktiv gesperrt.
- Hugging Face meldet die neue Revision auch als tatsächlich laufende
  Runtime auf `zero-a10g`. `/healthz` bestätigt das festgelegte Modell
  geladen im Vorbereitungsmodus. Die Initialisierung prüft beide
  Rechentypen vor der GPU-Registrierung. Kein Videoauftrag und kein
  Cloudflare-Deployment.
- [GitHub CI 50838305708](https://github.com/manuelk2607/Slop_Urself/actions/runs/50838305708)
  auf `6660409` vollständig erfolgreich (Safety/CPU, Chromium, macOS
  WebKit). Alle 20 öffentlichen Produktions-Smoke-Checks auf Worker
  `47092c55-befc-49c7-b7f6-da14c4d8fa04` bestanden, einschließlich der
  Sperre öffentlicher KI-Aufträge. Die Testsitzungen beider Profile und
  ein neues befristetes Testfenster fehlen für den nächsten realen
  Auftrag. Die sichtbare Umsetzung des Prompts und die vollständige
  KI-Partie sind weiterhin offen.

### Eindeutige Ausgabe für die befristete Sichtprüfung

- Der begrenzte Prüfdienst bindet pro Auftrag die erste Ausgabe dauerhaft
  an ihren Anfragedigest. Dieselbe Anfrage erhält das vorhandene Ticket,
  abweichende Bytes werden auch nach einem Neustart abgewiesen. Der Abruf
  prüft die Frist der Sichtdatei unmittelbar. Eine nachträgliche Freigabe
  endet mit demselben endgültigen Fehler wie ein fehlgeschlagenes Prüfticket.
  Bereits erteilte, digestgebundene Entscheidungen bleiben wieder abrufbar.
- Moderations-Build, 47 lokale Moderationstests und Abgleich beider
  genehmigter Eingaben ohne externe Modellanfrage bestanden. Für Commit
  `4660c9c` ist Safety/CPU in
  [GitHub CI 50890274102](https://github.com/manuelk2607/Slop_Urself/actions/runs/50890274102)
  grün, ebenso Chromium und macOS WebKit. Der
  kostenlose HF-Space hat weiterhin Revision
  `edb01d861a8c4fd58522651d7429b861579fd937` geladen und meldet
  Vorbereitungsmodus. Kein GPU-Auftrag und kein Cloudflare-Deployment.
  Für den gezielten Live-Test fehlen frische Sitzungen der beiden Profile
  und ein neues begrenztes Testfenster mit dem aktualisierten Prüfdienst.

### Neu vorbereitete begrenzte Abnahme

- Die zwei bisher genehmigten synthetischen Testfälle sind im neuen
  lokalen Prüfdienst hinterlegt. Der temporäre Prüfeingang liefert
  authentifiziert HTTP 200, anonym HTTP 401. Die festgelegte Wan-Revision
  `edb01d861a8c4fd58522651d7429b861579fd937` ist mit der Kampagne bis
  22:27 UTC aktiv. HF bestätigt `RUNNING` auf `zero-a10g` und das
  geladene Modell. Noch kein GPU-Auftrag.
- Die befristete Fassung aus `4660c9c` ist als produktiver Worker
  `dd2ba5f5-9bc9-4658-a61e-2c62cd0e7893` verifiziert. Build, Wrangler-
  Trockenlauf und 20 öffentliche Produktionsprüfungen bestanden.
  Anonyme Prüfstatusabfrage HTTP 401 und allgemeine KI-Sperre aktiv.
  Vorherige Version `47092c55-befc-49c7-b7f6-da14c4d8fa04` als Rückkehrpunkt.
  Der Betreiber bestätigte beide Profile in derselben Lobby mit jeweils
  300 Sekunden persönlichem Restkontingent.
- Ballauftrag `652353f5-78c0-47dd-9665-4a58be2ece65` auf dem Float32-
  Kandidaten. Eingabe akzeptiert, Ausgabe in der privaten Sichtprüfung.
  FFprobe bestätigt H.264/yuv420p in 512×512 mit 121 Frames und
  5,041667 Sekunden. Alle 121 Frames wurden automatisch geprüft. Bewegung
  des Balls über alle Frames: vertikal 1,44 %, horizontal 2,25 % der
  Bildabmessung. Der Betreiber sah ein Zittern, keine erkennbare
  Hüpfbewegung. Der Clip erhielt keine Sichtfreigabe. Aus
  Manuel260702 wurden laut HF-Anzeige 1,1 von 5 Minuten verbraucht
  (rund 66 Sekunden, auf Zehntelminuten gerundet). Manuel2607 blieb
  bei 300 Sekunden. Die Nachprüfung bestätigt erneut die Zuordnung zum
  erstellenden Konto. Kein Folgeauftrag. Die Sichtdatei wurde nach Ablauf
  der Frist gelöscht. Der HF-Space bestätigt Vorbereitungsmodus und
  deaktivierte Generierung. Cloudflare ist auf
  `47092c55-befc-49c7-b7f6-da14c4d8fa04` zurückgestellt. Dort bestanden
  erneut alle 20 öffentlichen Prüfungen. Keine vollständige KI-Partie und
  keine allgemeine Freigabe.
- Unabhängige Lobby-Korrektur `e7dd339` und Testkorrektur `36b43a8`
  auf `codex/copy-room-code`:
  „Code kopieren“ und „Copy code“ kopieren den reinen Raumcode. Build und
  gezielte Browserprüfungen in Chromium und WebKit, jeweils auf Deutsch
  und Englisch, bestanden. Der Mehrspieler-Browsertest besteht lokal
  mit beiden Browsern. Im vollständigen
  [GitHub-Lauf](https://github.com/manuelk2607/Slop_Urself/actions/runs/50893073137)
  waren die Kopierprüfung, Chromium und Safety/CPU grün. WebKit blieb im
  späteren Variantentest an der noch nicht bestätigten Vorschau stehen.
  `0d85065` aktiviert die Vorschau dort per Tastatur und wartet auf die
  bestätigte UI. Gezielter Variantentest in WebKit und vollständige
  [GitHub CI](https://github.com/manuelk2607/Slop_Urself/actions/runs/50895122673)
  bestanden. `0d85065` auf main und als Worker
  `858b1332-d477-480b-92ed-a75ea55e4be6` veröffentlicht.
  Die beiden Beschriftungen und 20 Produktionsprüfungen sind bestätigt.
  Die allgemeine KI-Sperre bleibt aktiv.

## 20. Dezember 2026 – Wiederverbindung nach dem Phasenwechsel

- Produktiv bestätigt: Worker `f614a407-bf9b-439a-96b3-9aea254b4a48`
  aus `d0c4e23`, 20 öffentliche Prüfungen bestanden. GitHub-Lauf
  [50509315905](https://github.com/manuelk2607/Slop_Urself/actions/runs/50509315905)
  auf main: Chromium, macOS WebKit und Safety-CPU bestanden.
- Raum 9B97 ließ sich im Browser nicht wieder aufnehmen. Der gespeicherte
  Würfel und die Fünf-Punkte-Bewertung bleiben im Archiv. Die lokale
  Moderationsbindung bestätigt beide Eingabefreigaben. Der Prüfzeitraum
  ist abgelaufen. Für den Ball liegen keine Ausgabe, kein nachgewiesener
  Wan-Start und keine beobachtete Kontingentänderung vor. Die Ursache des
  Raumverlusts bleibt offen. Kein neuer Auftrag gestartet.
- Die Wiederverbindungsfrist von sechs Minuten gilt jetzt für alle
  laufenden Spielphasen. Eine abgelaufene Anmeldung sperrt die alte
  Verbindung und lässt den Platz zur Wiederanmeldung bestehen. Die
  Wiederaufnahme erfordert wieder das passende Konto, den Raum-Schlüssel
  und die persönliche HF-Verbindung. Bewusstes Verlassen und aktive
  Widerrufe bleiben sofort wirksam. Abbrüche vor der Generierung
  protokollieren einen festen Verarbeitungsschritt ohne Medien oder
  Zugangsdaten. 308 App-Tests bestanden, ein optionaler Skip, Build,
  Worker-Typprüfung und gezielte workerd-Integration bestanden.
- Die ZeroGPU-Space-Metadaten belegen, dass die abgelaufene Freigabe den
  Neustart verhinderte. Die festgelegte Revision bleibt unverändert.
  Nur der Vorbereitungsmodus wurde wieder eingeschaltet.
- Der gezielte Anmeldetest fand im lokalen Passwortmodus eine
  unbeabsichtigte Wiederaufnahme. `fd2cf1b` beschränkt sie auf die
  Worlds-Anmeldung. Konto- und Worlds-Browsertests bestanden in Chromium
  und WebKit, ebenso die Mehrspieler- und Reload-Prüfungen beider
  Browser. Build und Wrangler-Trockenlauf bestanden. Beide Git-Zweige
  zeigen auf `fd2cf1b`. [GitHub 50673388182](https://github.com/manuelk2607/Slop_Urself/actions/runs/50673388182):
  Safety-CPU, Chromium und macOS-WebKit bestanden inzwischen vollständig.
- Worker `8aa503c5-c15e-40be-816f-a4911f4c4e1e` bestand erneut 20
  öffentliche Prüfungen. Die KI-Sperre für allgemeine Uploads ist aktiv.
  Ein anonymer Abruf des Prüfauftrags erhält HTTP 401.
- Beide Testkonten meldeten vor dem neuen Lauf 300 Sekunden. Die
  feste Wan-Revision läuft auf kostenloser ZeroGPU-Hardware mit
  geladenem Modell. `d9088ea` hält die Zugangsdaten für die Prüfwerkzeuge
  außerhalb des Repositorys. Der befristete Prüfdienst hat dieselben zwei
  freigegebenen Eingaben und eine vorgeschriebene Sichtprüfung je Ausgabe.
  Zugang getestet: anonym 401, autorisiert 200. Der Betreiber hat beide
  Spielprofile in einer klassischen Lobby und den Ball als nächsten
  Testfall bestätigt. Vor dem Absenden waren keine Prüfaufträge belegt.
- Ballauftrag `8be091f8-3aa9-4b47-a416-d133f7d8e9f6` wurde dem vorgesehenen
  zweiten Profil zugeordnet. Eingabeprüfung bestanden, echte Wan-Inferenz
  12/12 Schritte in rund 46 Sekunden. Ausgabe H.264 yuv420p, 640×640,
  121 Frames in 5,041667 s. Die automatische Ausgabeprüfung erfasste alle
  121 Frames. SHA-256 `34ed49f7781a54ec1f8944ca32c353848dbbbb93ffe55de582410a62c4c0af87`.
  Der gelbe Ball bleibt im Clip fast ortsfest. Die geschätzte vertikale
  Schwerpunktspanne beträgt 4,81 Pixel bei 640 Pixel Höhe. Deutliche
  Hintergrundartefakte. Die geforderte Bewegung ist weiterhin unzureichend.
- Der Betreiber bestätigte die verfehlte Bewegung. Der Clip erhielt
  keine Sichtfreigabe für die Partie. Das andere HF-Konto blieb bei
  300 Sekunden. Für Manuel260702 wurden vor dem Auftrag 300 Sekunden und
  danach direkt im HF-Konto 1,1 von 5 Minuten Verbrauch abgelesen (rund
  66 Sekunden, auf Zehntelminuten gerundet). Beim vorausgegangenen
  Würfeltest sank ausschließlich Manuel2607 von 152 auf 85 Sekunden.
  Damit ist die persönliche Kontingentbelastung mit echten Aufträgen in
  beiden Richtungen beobachtet. Ein revisionssicheres HF-Abrechnungsprotokoll
  und eine garantierte Kostenobergrenze je Auftrag liegen nicht vor.
- Die öffentliche Prüfung vom 21.12. ergab 20 bestandene Checks auf Worker
  `8aa503c5-c15e-40be-816f-a4911f4c4e1e`. Die befristete Freigabe ist
  abgelaufen. `/healthz` des gepinnten Wan-Producers meldet keine aktive
  Generierung. Die vollständige lokale Browsermatrix für `fd2cf1b` ist
  bestanden, ebenso GitHub E2E auf Zweig `codex/worlds-audit-release`.
  Der doppelte main-Lauf 50674303658 wurde nach grünem Safety-Job abgebrochen.
- Die Rezeptvariante in `codex/wan-motion-candidate` verarbeitet nur die
  bereits gebundenen, geprüften Eingaben und verwendet 20 feste Schritte,
  kleinere Latentgrößen und den bisher fehlenden Negativprompt. Gewichtspins,
  121 Frames und 24 fps bleiben gleich. 308 App-Tests (ein optionaler Skip),
  44 Producer-Tests, Build und Worker-Typprüfung bestanden. Keine reale
  Qualitätsmessung für dieses Rezept. Nächster Schritt: exakte Revision
  im Vorbereitungsmodus prüfen und einen begrenzten Bewegungsvergleich
  durchführen. Vollständiger Live-Spielablauf und qualifizierte Moderation
  für allgemeine Spieleruploads fehlen weiterhin.

## 19. Dezember 2026 – Würfelauftrag und raumübergreifende Prüfung

- Raum 4B9C, Worker c3a4664a-4444-4c39-a236-92a79fd8e963, Auftrag
  9c20c39c-eb0b-4c01-b816-afb8d063851a. Eingabeprüfung bestanden.
  Der HF-Prozess meldete 36/50 nach 137 s und am 19.12. um 08:32:27 UTC
  einen Fehler in allocation_or_inference. Kein MP4 beim Prüfdienst.
  Die genaue Ausnahme wurde nicht protokolliert. Auftrag nicht wiederholen.
- Letzte gemeldete Kontingente vor/nach diesem Lauf 296 → 152 beim
  Würfelkonto, 300 → 300 beim Ballkonto. 144 s Differenz übersteigen
  die SDK-Anforderung von 120. Keine garantierte Abbuchungsgrenze.
  Ein Gegenversuch mit dem Ball und ein erfolgreiches Video fehlen.
- dc06160 und 99af614. 12 feste Schritte bei 121 Bildern und 24 fps,
  identische Modellgewichte. HF-Revision 08c861f8092d8843fa1207ab105afad5c97066fb,
  alle neun Dateien überprüft, Modellstart auf ZeroGPU bestätigt.
  Ergebnisabfragen teilen eine Vier-Minuten-Frist. Die zwei festen Profile
  dürfen in beliebigen klassischen Zweierlobbys testen. Jeder zugelassene
  Auftrag bleibt an den ursprünglichen Raum gebunden. Ein neuer Raum
  erneuert keine belegten Plätze. Keine allgemeine KI-Freigabe.
- Lokal 305 App-Tests bestanden, einer übersprungen, 43 Producer-Tests,
  Builds und Typprüfung bestanden. Abstimmung nach Serverbestätigung in
  Chromium und WebKit geprüft. workerd mit simulierten Anbietern bestanden,
  einschließlich Kontotrennung, Freigabe und Wiederaufnahme.
- GitHub 50505038673 für 99af614 grün einschließlich WebKit, Chromium
  und Safety. Commit auf main und codex/worlds-audit-release bestätigt.
  Cloudflare d5c84dbe-1c1a-4c43-a5a3-e8bdebf30be2 besteht 20 Smoke-Checks.
  HF-Pflicht und allgemeine Sperre aktiv. Prüfzugang lokal und extern
  geprüft (401 anonym, 200 im passenden Prüfkontext).
- Die zweite CI-Ausführung auf main (50506222567) traf eine instabile
  Sechs-Stunden-Grenze im Test. 03bcce7 verwendet für beide Seiten
  denselben Zeitpunkt. 43 Producer-Tests und GitHub-Safety erneut grün.
- Neuer Auftrag a93e3ccb-456d-4c04-897b-7ab085254f82. Wan 12/12 Schritte
  in 46 s, H.264 yuv420p 640×640, 121 Frames, 5,041667 s. Die automatische
  Ausgabeprüfung und Sichtprüfung sind erfolgt. SHA-256
  b395b3a2ac82ea99d89193c976f4c014850e8b2c438b104535c48e829a476edf.
  Freigabe um 15:46 UTC abgerufen. Der Würfel rotiert nicht erkennbar,
  Bildartefakte im Hintergrund. Promptqualität ungenügend. Der bisherige
  Ladebildschirm erklärte die nötige Sichtprüfung nicht. Neuer Hinweis
  DE/EN für diesen Testpfad.
- Nach dem Würfel 152 → 85 auf dem erstellenden Konto, 300 → 300
  beim zweiten Profil (Nutzerablesung). In Neon nur lesend bestätigt:
  9B97, ein archivierter Clip, eine Stimme, fünf Punkte, PLAYING.
  Keine Bestätigung der Wiedergabe in beiden Browsern. Der aktive Raum
  war später laut Nutzer nicht mehr auffindbar. Ursache nicht belegt.
- Ball c08019e5-15b2-4676-ad97-4a39156199e6, Eingabe erlaubt, 85/300
  unverändert, weder Inferenzfortschritt noch Ausgabe nachgewiesen.
  Keine automatische Wiederholung. Nächster Schritt im bestehenden
  Prüfzeitraum: als Manuel_Test /api/hf/validation?status=job abrufen.
  Ein claim bestätigt die Übernahme vor der Zuteilung, keine Abbuchung.
- Verbindungsabbrüche während der Generierung behalten den Platz sechs
  Minuten auch über einen Phasenwechsel. Die normale Lobbyfrist von
  90 Sekunden und sofortiges Verlassen bleiben bestehen. 307 Tests
  bestanden, einer übersprungen, beide Builds und workerd bestanden.

## 19. Dezember 2026 – Warteschleife bei der Eingabeprüfung

- Raum 83F6: HTTP 503 beim Einreichen, anschließend 404 beim Suchen
  eines fehlenden Auftrags. Keine GPU-Ausführung. Die Ursache des ersten
  503 ist nicht belegt. `5c3afa9` beendet diese Abfragefolge.
- Auch nach bestätigter Annahme wird ein endgültig fehlgeschlagener
  Prüfauftrag jetzt mit seinem Inhaltsdigest gemeldet. Nur der passende
  Fehler beendet das Warten. Ein vorübergehender 503 bleibt wiederaufnehmbar.
  Es gibt keine automatische zweite Einreichung und keine Freigabe bei Fehlern.
- Lokal bestanden 8 Journaltests, 45 Diensttests einschließlich realer
  HTTP-Abrufe über Ticket und Prüfsumme, Typprüfung, beide Builds und
  workerd mit simulierten Anbietern. Der vorhandene Nachweis für beide
  festen Eingaben passt weiterhin. Keine allgemeine Medienfreigabe.
- `79e5dd0`: GitHub-Lauf `50461630791` bestand Safety-CPU, Chromium und
  WebKit nach einem nativen Node-Absturz beim Vorgänger. Zusätzlich
  bestätigt `92290ec` im Raumtest die Rückkehr zur Eingabe, je eine Meldung
  an beide Clients, Löschung der Zwischenablage und null Budgetstarts.
  54 gezielte lokale Tests bestanden. Beide Branches enthalten `92290ec`.
- Die allgemeine Version `b03fbd87-746d-43c5-afe8-0587777d99bf` und das
  begrenzte Fenster `de6379ce-b2b6-4a03-849b-7c70f283bd5a` bestanden je
  20 Produktionsprüfungen. Allgemeine KI-Sperre aktiv. Ein absichtlich
  ungültiger Versionswert über den echten Tunnel endete sofort mit 503,
  ohne Auftrag oder Anbieterverbrauch. Die beiden exakten PNGs bestanden
  lokal die echte Normalisierung und HTTP-Queue mit simuliertem Urteil.
- Raum 42CC, beide Ausgangswerte laut Betreiber 300 Sekunden.
  Space `76f48463` mit Modell `b8fff731` lief ab 08:03 UTC auf zero-a10g,
  begrenzt auf 120 Sekunden je Konto. Der Würfel bestand die Prüfung
  (ein Auftrag, eine Anfrage). HF meldete um 08:04:58 UTC eindeutig
  `durable_claim` und keinen GPU-Start. Fenster geschlossen und
  `b03fbd87` wieder produktiv. Keine automatische Neueinreichung.
- Beim tatsächlichen Python-Rückruf mit ungültiger Testfreigabe kam
  Cloudflare 403/1010 ohne Worker-Header. Der identische Test mit
  Produktkennung erreicht den Worker und wird dort korrekt abgelehnt
  (503, producer_claim_rejected). Ein echter positiver Rückruf steht aus.
  `dff31dc` bestand 42 CPU-Tests inkl. Gradio. Die neue HF-Revision
  `d54985e590ef1ecf240c3939945a8378750becd7` wurde im Vorbereitungsmodus
  veröffentlicht. Alle neun Dateien per SHA-256 bestätigt. Der Client
  unterscheidet den fehlgeschlagenen Rückruf jetzt von einem Bildfehler.
  Beide Betreiberwerte blieben bei 300 Sekunden. Nächster Schritt: begrenzte Abnahme des korrigierten Rückrufs.
- `9b5ea8e` lief mit `c395a328-5a8b-41e0-965a-08c6fa8fee7a` für
  die zwei festen Fälle. 20 öffentliche Prüfungen bestanden. Würfelauftrag
  `862b1577-8b7c-43f0-a141-f41aeab990a6` erreichte nach positiver Prüfung
  die GPU-Funktion und scheiterte 08:15:34 UTC nach erfolgreicher
  Einmalbestätigung: WanPipeline.__call__ akzeptiert kein image. Kein
  Video, keine Ausgabeprüfung. Nicht erneut absenden. Worker zurück
  auf `b03fbd87`, HF-Vorbereitungsmodus wieder angefordert.
- Die geprüfte Diffusers-0.42.1-Datei bestätigt den Signaturfehler.
  `4b1ce7a` verwendet dieselben Modellgewichte über WanImageToVideoPipeline
  und prüft vor der GPU-Registrierung die vollständige Aufrufsignatur.
  Alle 43 Producer-Tests bestanden. HF-Revision
  `b066c9dbe7dac024cdc8377ae909036dcbb2dd44` im Vorbereitungsmodus
  veröffentlicht (9 Dateien abgeglichen). Echte Initialisierung inkl.
  Signaturprüfung auf zero-a10g bestätigt. Der Betreiber meldete nach
  dem gescheiterten GPU-Auftrag 296 statt 300 Sekunden beim Würfelkonto
  und unverändert 300 beim Ballkonto. Das zeigt Verbrauch beim ersten
  Konto, belegt noch keine vollständige Zwei-Konten-Videoprüfung.
- `20dd190`: 303 App-Tests bestanden, ein optionaler Test übersprungen.
  Beide lokalen Sprachtests, TypeScript, Build und workerd bestanden.
  Der Eingabenachweis passt. HF hat ein neues befristetes Fenster für
  die korrigierte I2V-Pipeline bestätigt. Die alte Auftrags-ID bleibt
  verbraucht. Keine automatische Neueinreichung.

## Wan-Vorprüfung und Moderationsnachweis für zwei feste Motive, 13. Dezember 2026 (M02/M03/M17)

- Das lokale HF-Prüffenster prüft die beiden persönlichen OAuth-Zugänge
  über den Identitätsendpunkt des normalen Wan-Spielclients. Es kontrolliert
  die festgelegte kostenlose Space-Revision vor und nach den beiden
  Leseaufrufen. OAuth-Zugänge bleiben flüchtig. Es gibt keinen GPU-Aufruf.
  Beide erneut verbundenen Konten bestanden die echte HF-Kontoprüfung.
  Für beide blieb `proxySubjectMatches=false` mit `actor_mismatch` und
  `opaque-unrelated`. Die Kennung kann nicht als Konto-ID verwendet werden.
- Die beiden bestätigten synthetischen Testmotive bestanden die erneute
  Eingabeprüfung mit ihrem effektiven Prompt und der aktuellen
  Moderationsimplementierung (`90ded04a…`). Zwei erlaubte Fälle, zwei
  kostenlose Anbieteranfragen, null GPU-Aufträge. Unautorisierter Zugriff,
  falscher Digest, nicht qualifizierte Freigabe und ungültige Videodaten
  wurden vor der Anbieteranfrage abgewiesen. Das Kampagnenwerkzeug bindet
  den lokalen Bericht an die beiden exakten PNG-Dateien, die effektiven
  Prompts und die Version der Prüfregeln. Die allgemeine Moderation für
  Spielermedien und die Moderation realer Wan-Ausgaben bleiben offen. Der
  lokale Bericht liegt unter `.local/audit-tests/live-qualification-a35b661b-c5b7-4b87-bc5a-a8d50756876f/report.json`.
- GitHub-Lauf `49035872314` scheiterte im workerd-Vertragstest. Die alte
  Testannahme verbot `Authorization` auch auf den drei ausdrücklich
  erlaubten persönlichen Producer-Routen. Die korrigierte Prüfung erzwingt
  die Weitergabe ausschließlich auf diesen Routen. Workerd-Integration,
  299 App-Tests (ein optionaler Skip), Build und Typprüfung bestanden lokal.
- Worker `e26e8536-465b-48da-b319-1df0502b1b26` bestand erneut 20 öffentliche
  Prüfungen. Der Space `dff8bc3d57dd2c330c431a324ba64d31de92ac70` meldet das
  gepinnte Modell geladen und bleibt im Vorbereitungsmodus. Die öffentliche
  KI-Sperre ist aktiv. `34ee56c` und der Merge `6960b56` sind auf GitHub.
  Die inzwischen separat veröffentlichte Worker-Version
  `bd882a82-283e-466a-80d4-0d38497fc9f1` bestand ebenfalls alle 20 Prüfungen
  einschließlich der Ablehnung eines GPU-Claims.
- Der begrenzte Paarversuch nutzt denselben dokumentierten HF-Transport
  wie die gemessenen CUDA-Aufträge. Eine kurz gültige, serverseitig
  signierte Freigabe bindet die Kampagne, Auftrags-ID, HF-Konto und denselben
  persönlichen Bearer an Upload und Queue. Der Producer prüft die
  übereinstimmenden Berechtigungsheader, aktive kampagnenspezifische
  Freigabe und unveränderten Proxy-Kontext im Scheduler. Eingabesignatur,
  kostenloses Einzelbudget, dauerhafter Einmal-Claim und Ausgabemoderation
  bleiben erforderlich. Die allgemeine Zuordnungsprüfung bleibt strikt.
  41 Producer-Tests, 299 App-Tests (ein optionaler Skip), Build und die
  gezielten workerd-Prüfungen bestanden ohne GPU. Commit `62d58cd` ist auf
  `codex/worlds-audit-release`. Die neun Dateien des Vorbereitungspakets
  auf HF-Revision `850d266764b0b769871063ba48d749070c383022` stimmten bytegenau
  überein. Das Testprogramm bestätigte danach erneut die getrennten HF-Konten,
  je sieben verbleibende Läufe und 297,29 beziehungsweise 298,92 kostenlose
  GPU-Sekunden. Die aktuell ausgeführte HF-Revision ist jetzt
  `850d266764b0b769871063ba48d749070c383022`. Ihr gepinntes Modell ist
  geladen, der unautorisierte Upload meldet HTTP 503. Die echte Gradio-HTTP-
  Warteschlange wurde separat mit dem signierten Transport und simuliertem
  GPU-Callback geprüft. Als Nächstes folgt der begrenzte Spielraum mit den
  zwei authentifizierten Profilen und Ausgabeprüfung.

- Abnahme des Testzweigs `9442ede`: GitHub Safety-CPU, Chromium und
  macOS-WebKit bestanden ([Lauf 49101202683](https://github.com/manuelk2607/Slop_Urself/actions/runs/49101202683)).
  Die lokale macOS-WebKit-Matrix war ebenfalls erfolgreich. `main` ergänzte
  die Prüfung jeder im Zehn-Spieler-Test bestätigten Stimme und bestand
  dieselben Jobs ([Lauf 49101522392](https://github.com/manuelk2607/Slop_Urself/actions/runs/49101522392)).
  Beide Stände sind im Testzweig zusammengeführt.
- Produktiv erneut bestätigt: Worker `bd882a82-283e-466a-80d4-0d38497fc9f1`,
  alle 20 öffentlichen Prüfungen bestanden; der GPU-Claim bleibt gesperrt.
  Der HF-Space läuft mit geladenem festgelegtem Modell und begrenztem Gratisbudget
  im Vorbereitungsmodus. Die neue Worker-Fassung ist dort noch nicht veröffentlicht.
  Die kurzlebige Cloudflare-Anmeldung und die lokalen HF-Prüfsitzungen sind
  abgelaufen. Kein Videoauftrag wurde gestartet. Nächster konkreter Schritt:
  neue Cloudflare-Anmeldung und beide Worlds-Spielprofile mit zugehöriger
  HF-Verbindung in denselben neuen Testraum bringen. Dann den begrenzten
  Prüfumfang an diesen Raum binden, den Transport je Konto kostenlos prüfen
  und je Konto genau ein genehmigtes Motiv einreichen. Die allgemeine
  Freigabe erfordert weiterhin qualifizierte Moderation für Spielermedien.


### Begrenzter Live-Versuch am selben Tag

Cloudflare ist wieder autorisiert. Der Produktionsstand `a99842e7-624a-428a-8e0b-689efb76ee4e`
auf Basis von `5abba28` bestand 20 öffentliche Prüfungen. Die produktive
Sperre und die Ablehnung eines nicht autorisierten GPU-Claims sind bestätigt.
Die sieben benötigten Worlds-Tabellen, die vorhandene Auditspalte und der
Abmeldeempfänger wurden geprüft. Es gab keine Datenbankänderung.

Die zwei Worlds-Spieler sind gemeinsam in der authentifizierten Lobby. Der
kurzlebige Prüfraum bindet die zwei verifizierten Spielprofile und die zwei
persönlichen HF-Konten an die jeweils zugewiesenen synthetischen Testmotive.
Der Moderator meldet für diesen Umfang betriebsbereit und weist öffentliche
Aufrufe ab. HF hat die begrenzte Aktivierung der gepinnten Revision auf
kostenlosem ZeroGPU bestätigt. Das Neuladen des Modells läuft. Nächster
Schritt: je einen Auftrag mit Nachmessung und Ausgabekontrolle durchführen.

Die gepinnte GPU-Laufzeit meldete danach Betriebsbereitschaft auf kostenlosem
`zero-a10g` mit maximal 120 Kontingentsekunden je Video. Die zwei angemeldeten
Testkonten zeigten vor dem ersten Upload 297 und 298 von je 300 Sekunden.
Der erste Browser-Upload scheiterte vor der Jobanlage: Das Frontend wandelte
jedes PNG in verlustbehaftetes JPEG um. Die Prüfung hielt das veränderte Bild
zurück. Weder Moderation noch GPU-Auftrag wurden für den Upload angelegt.
Ein bereits passend dimensioniertes PNG bleibt jetzt verlustfrei. Chromium
und natives macOS-WebKit bestätigen bei beiden Motiven die exakten Pixel
einschließlich serverseitiger Normalisierung. Die übrigen Größen behalten
die vorhandene Aufbereitung. Allgemeine Freigabe weiterhin gesperrt.


Worker `7249a967-b31d-4c76-b2ae-2c8f4a556b18` (`1a3a983`) lieferte die
Upload-Korrektur aus. Alle 20 öffentlichen Prüfungen bestanden. Im Spiel
bestand danach erstmals die echte Moderation des ersten PNG/PROMPT-Paars.
Der Wan-Callback brach anschließend ausdrücklich vor dem GPU-Aufruf ab.
Die Ursache ließ sich mit der echten lokalen Gradio-Queue reproduzieren:
Gradio behandelt getaggtes `FileData` als Datei und ergänzt beim
Vorverarbeiten die Felder `url`, `size` und `is_stream`. Der kontrollierte
JSON-Endpunkt weist diese unerwarteten Felder zurück. Der Worker sendet
ihm jetzt die einfache JSON-Struktur des ursprünglichen privaten Uploads.
Der Regressionsfall bestätigt den alten Abbruch ohne GPU/Claim und die
Ausführung bis zur simulierten GPU-Funktion mit dem korrigierten Format.
Workerd, 41 Producer-Tests, 299 App-Tests (ein optionaler Skip) und Build
waren erfolgreich. Beide persönlichen Kontingente blieben laut Betreiber
bei 297 beziehungsweise 298 Sekunden. Der Space wechselt für den beendeten
Versuch zurück in den Vorbereitungsmodus. Nächster Schritt ist ein frischer
eng begrenzter Live-Lauf unter Wahrung des unveränderten Einmal-Claims.

Das zweite Testfenster wurde mit Worker `3bbd5e01-f4ce-45f7-b2f5-bf5a22a58a0a`
und dem gepinnten kostenlosen Space bereitgestellt. Es lief ab, bevor ein
Auftrag eingereicht wurde. Der lokale Nachweis umfasst null Eingabejobs, null
Ausgabejobs und null Moderationsaufrufe. Der Producer lehnte nach Ablauf die
Generierung ab. Cloudflare wurde auf die gleichwertige Version mit aktiver
Sperre zurückgestellt (`daae63d2-0238-40c3-81ce-7e72615940fc`). Alle 20
öffentlichen Prüfungen bestanden, einschließlich der Ablehnung eines
unautorisierten GPU-Claims. Der echte Video- und Kontingentnachweis bleibt offen.

GitHub-Lauf `49140285655` bestand Chromium und Safety-CPU. In der zweiten
Zehn-Spieler-Partie von WebKit endete die automatische Videovorschau, während
der Test die bereits bestätigten Stimmen noch auf dem Abstimmungsbildschirm
abfragte. `9708b36` trennt den Test der neun Stimmbestätigungen von der
automatischen Wiedergabe. Beide Browser bestanden den gezielten Test unter
workerd mit insgesamt 81 Stimmen und übereinstimmenden Endergebnissen.
GitHub-Lauf `49167547702` bestand Safety-CPU und Chromium. Ein neuer Push
ersetzte den noch laufenden WebKit-Lauf.
Der neue, vom Betreiber bestätigte Testraum ist in Worker
`7b074001-eb22-4db8-a5fa-405c07b0a08e` für genau dieselben Profile und Motive
gebunden. Alle 20 öffentlichen Prüfungen bestätigten die aktive allgemeine
Sperre. Der kampagnenspezifische Moderator bestätigte die exakte Version,
gab anonym HTTP 401 zurück und meldete keine allgemeine Qualifikation.
HF bestätigte die befristete Aktivierung der gepinnten kostenlosen Laufzeit.
Der Space meldete anschließend `RUNNING` mit dem gepinnten Modell und
einer Obergrenze von 120 kostenlosen Sekunden je Auftrag. Die Betreiberwerte
vor dem Würfelauftrag waren 298 und 297 Sekunden. Das Würfelmotiv bestand
die Eingabemoderation. Die veröffentlichte Gradio-Laufzeit wies den Auftrag
danach ausdrücklich vor der GPU-Ausführung ab. Die allgemeine Fehlermeldung
benennt keine konkrete Vorbedingung. Die separate Identitätsdiagnose mit
`actor_mismatch` beweist diese Ursache nicht. Das Spiel meldete, dass Wan
nicht abgerufen werden konnte. Beide Betreiberwerte blieben unverändert
bei 298 und 297 Sekunden. Es gab keinen zweiten Auftrag und keine Ausgabe
zur Moderation.

Der Worker wurde auf `daae63d2-0238-40c3-81ce-7e72615940fc` zurückgestellt.
Alle 20 öffentlichen Prüfungen bestanden erneut. HF hat das Ende des
Testfensters und die Rückkehr in den Vorbereitungsmodus angenommen.
Die getestete Producer-Änderung protokolliert jetzt die genaue Prüfphase
vor einer Ablehnung im begrenzten Space ohne Nutzerdaten. Alle 41 lokalen
Producer-Tests einschließlich realer Gradio-HTTP-Queue bestanden. Die neue
Space-Revision `76f48463765dde14af80b3308a5a9fd6f5f7d9e6` wurde über Git-Ref
und die Prüfsummen aller neun veröffentlichter Dateien bestätigt. Nur
`app.py` unterscheidet sich gegenüber der letzten Space-Revision. Der
aktualisierte Worker erwartet jetzt exakt diese Revision. Live bestätigt:
Space `RUNNING` auf Gratishardware, Modell geladen, Vorbereitungsmodus
aktiv. Worker `a43d5440-4f21-4707-baa4-cb59282a2589` auf Basis von `91fb345`
bestand alle 20 öffentlichen Prüfungen einschließlich aktiver KI-Sperre.
Typprüfung, Build und workerd-Prüfungen für den neuen Pin bestanden.
GitHub-Lauf `49169087525` bestand Safety-CPU, Chromium und WebKit.
`91fb345` wurde per Fast-forward auf `main` veröffentlicht.
Für die beiden bestätigten Profile ist das nächste begrenzte Fenster
jetzt auf Worker `05663dbf-4f39-4b15-9d20-1e91dbad3161` aktiv. Alle 20
öffentlichen Prüfungen bestanden, der exakte Moderator liefert mit
Freigabe HTTP 200 und anonym HTTP 401. Die neue Space-Revision meldet
`RUNNING` mit gepinntem Modell und 120 kostenlosen Sekunden je Auftrag.
Vor der ersten Einreichung wechselte der Betreiber den Raum. Dieselbe
Kampagne mit demselben Einmal-Ledger und unveränderten Kontozuordnungen
wurde auf Worker `2984e9b9-8c39-496d-be2a-d9779799db3f` an den neuen Raum
gebunden. Alle 20 öffentlichen Prüfungen bestanden erneut.
Der Upload erreichte die persistente Warteansicht. Der Tunnel zählte
eine Ablehnung mit HTTP 503 und anschließend wiederholte HTTP-404-Antworten.
Beide Gesundheitsproben waren erfolgreich. Der Moderator hatte weder
Eingabe noch Ausgabe angelegt. Der alte Worker suchte trotzdem bis zum
Ablauf des lokalen Auftrags nach einem unbekannten Ticket. Der genaue
Grund für die erste Ablehnung blieb im alten Moderator unbeobachtbar.
Die Rücksetzversion `a43d5440-4f21-4707-baa4-cb59282a2589` wurde bestätigt,
HF bestätigte den Wechsel zurück in den Vorbereitungsmodus.

Eine ausdrückliche Ablehnung beendet die Inhaltsprüfung. Geht die
Bestätigung beim Transport tatsächlich verloren, bleibt ein begrenztes
Wiederfinden per Prüfsumme möglich. Dafür wird kein zweiter Auftrag
abgesetzt. Ein fehlendes Ticket nach der Wartezeit beendet den Versuch
mit einer Meldung in der gewählten Spielsprache. Der begrenzte Moderator
und der Worker protokollieren feste Fehlerphasen und Statuscodes ohne
geprüfte Inhalte oder Zugangsdaten. Die zwei synthetischen Eingaben passen
weiterhin zum geprüften Nachweis. Nächster Schritt: die genaue Ablehnung
mit der neuen Diagnose verifizieren. Es gibt weiterhin keinen echten
Wan-Video- oder persönlichen Abrechnungsnachweis.


## Deutsch und Englisch im Spiel

- Die Spiellobby und laufende Partien haben einen erreichbaren DE/EN-Schalter.
  Oberfläche, Dialoge, Statusmeldungen und Statistik verwenden getrennte
  Übersetzungskataloge. Spielernamen, Prompts und Antworten bleiben erhalten.
- Der Schalter speichert die Wahl auf Slop Urself. Nach der zentralen Anmeldung
  übernimmt Slop Urself die im Hub gespeicherte Präferenz. Beim Umschalten
  bleiben Anmeldung, Raum und Formulareingaben erhalten.
- Verifiziert: Build und Typprüfung, 299 Unit-Tests (ein optionaler Skip),
  Chromium und WebKit mit 320-Pixel-Ansicht und simuliertem Worlds-Profil.
  Die Prüfung der Statistik deckt den übersetzten Löschhinweis und die
  unveränderte Auswahl beim Sprachwechsel ab. Im Archivspiel wurden 4,0/5
  auf Deutsch und 4.0/5 auf Englisch im selben Spielergebnis geprüft.
- Spieloberfläche bis `6040b67` veröffentlicht. Worker
  `bd882a82-283e-466a-80d4-0d38497fc9f1`, Rollback-Version
  `e26e8536-465b-48da-b319-1df0502b1b26`. Produktiv geprüft in Chromium
  (1280 Pixel) und WebKit (320 Pixel), jeweils DE/EN, Sprachwahl nach
  Neuladen und Worlds-Anmeldelink. Die ausgelieferten Dateien entsprechen
  dem geprüften Paket. Zentrale Anmeldung und Generierungssperre sind aktiv.
- GitHub Actions: Chromium und CPU-Tests bestanden. Der WebKit-Gesamtlauf
  bestand die Sprachprüfungen und lief im Zehn-Spieler-Cloudflare-Test
  beim Warten auf die Stimmenanzeige in ein Zeitlimit. Derselbe Test
  bestand isoliert in lokalem WebKit mit Workerd und allen 81 Stimmen.
  [GitHub-Testlauf](https://github.com/manuelk2607/Slop_Urself/actions/runs/49100323270)
- Der Zehn-Spieler-Test prüft jetzt zusätzlich die serverseitige Bestätigung
  für jede Stimme. Der Test bestand lokal mit Workerd in Chromium und
  WebKit mit je 81 bestätigten Stimmen. Die neue GitHub-Prüfung steht aus.

## Direkte ZeroGPU-Kontingentmessung, 12. Dezember 2026 (M17)

- Commit `5ef1bf0` begrenzt die effektive Wan-Zeit auch nach der Skalierung
  durch das ZeroGPU-SDK. Der kostenlose Test-Space läuft auf Revision
  `f8e12625252364c3b048210fd6693a344b43d3a4`. Der Live-Endpunkt bestätigte
  das gepinnte, geladene Modell, `large`, 80 Sekunden am SDK und 120
  normalisierte Kontingentsekunden. Der leere Uploadversuch ergab HTTP 503.
  Der produktive Worker `e26e8536-465b-48da-b319-1df0502b1b26` meldete
  weiterhin die Generierungssperre.
- Der Betreiber hat kostenlose GPU-Prüfungen freigegeben. Der neue
  Messpfad führt je Testkonto höchstens einen CUDA-Test in der
  Vorbereitungsumgebung aus, ohne Bild, Prompt oder Video. Die signierte
  Freigabe bindet Prozess, persönliche Zugangsdaten, Slot und Frist. Die
  zwei unabhängigen HF-Zeit- und Laufzähler werden vor und nach jedem
  Aufruf geprüft. Ein unklarer Auftragsstatus beendet die Messung. Die
  Ergebnisse können die Videofreigabe nicht umschalten.
- `5dcc654` wurde auf beide Projektbranches gepusht. Die bytegenau geprüfte
  HF-Revision `11a70973c9219f0ada30fcd1faa26118858def13` läuft auf
  `zero-a10g` im Vorbereitungsmodus. Die CUDA-Probe reserviert dort vier
  normalisierte Sekunden je Konto. Eine unsignierte Anfrage erhält HTTP 403.
  299 App-Tests (ein optionaler Skip), 40 Producer-Tests, Build und
  Typprüfung bestanden. [GitHub-Testlauf 49034050059](https://github.com/manuelk2607/Slop_Urself/actions/runs/49034050059)
- Live-Versuch mit zwei bestätigten persönlichen HF-Konten: Beide meldeten
  zuvor je 300 Sekunden und acht Läufe. Der Aufruf für A ergab HTTP 403.
  Beide Werte blieben gleich. Die aktuellen, auf die Auftragskennung
  gefilterten Space-Logs enthielten keinen Aufruf des GPU-Allocators.
  Kein Auftrag wurde wiederholt, Konto B wurde nicht eingereicht.
  Daraus folgt kein Abrechnungsnachweis.
- Ein signierter Leseaufruf prüft nun bei beiden Konten die Freigabe, die
  weitergereichten HF-Header, die native Scheduler-Anfrage und das
  persönliche Gratisbudget vor der ersten GPU-Anforderung. Er liefert
  einen begrenzten Fehlercode und kann wegen separater Signatur keine
  Allocation auslösen. Der Videopfad prüft unverändert die persönliche
  Zuordnung und bleibt blockiert. Code `90c8eb5` ist auf beiden Branches.
  Die neun Dateien der HF-Ausgabe
  `dff8bc3d57dd2c330c431a324ba64d31de92ac70` wurden bytegenau bestätigt.
  Sie läuft auf `zero-a10g` im Vorbereitungsmodus mit geladenem Modell.
  Vier kostenlose Kontingentsekunden pro Messaufruf sind bestätigt. Ein
  lesender Transporttest mit erfundenem Zugangswert erreichte nur dann
  die Kontoprüfung, wenn der Standard-Header `Authorization` mitgesendet
  wurde. Mit `X-HF-Authorization` allein erreichte der Header den Dienst
  bei diesem Test nicht. Die Messung sendet beide Header und prüft beide
  Konten vorab. Kein GPU-Auftrag bei diesem Transporttest.
  [GitHub-Testlauf 49034760519](https://github.com/manuelk2607/Slop_Urself/actions/runs/49034760519)
- Der erste GitHub-Lauf für `5ef1bf0` bestand Chromium und Safety CPU;
  WebKit endete beim Neun-Stimmen-Abgleich im Zehnspieler-Test. Der gezielte
  lokale WebKit-Test bestand auf Node und workerd. Der fehlgeschlagene
  GitHub-Job wurde erneut gestartet und bei einer neueren Veröffentlichung
  abgebrochen.
  [GitHub-Testlauf 49004109722](https://github.com/manuelk2607/Slop_Urself/actions/runs/49004109722)
- Der begrenzte Moderationsdienst entfernt manuell freigegebene Prüfclips
  beim ersten Abruf des Prüfergebnisses. Ausstehende Clips bleiben bei einem
  frühen Neustart für die manuelle Sichtung verfügbar. Der Dienst räumt alte
  gebundene Dateien beim Start und minütlich auf, auch nach Kampagnenablauf.
  Die Prüfung bestätigte, dass fremde Dateien erhalten bleiben und die
  Freigabe nach der Löschung erneut abrufbar ist. 45 Moderationstests und
  Moderations-Build bestanden.
- Um 22:35 UTC erhielten die getrennten HF-Konten auf derselben HF-Revision
  je eine echte, kostenlose CUDA-Zuteilung. Die gefilterten Laufzeitlogs
  bestätigten je eine Übergabe und Allocation (`12d013c6…A/B`). Messung A:
  300 → 297,292585 Sekunden und 8 → 7 Läufe nur für A. Messung B:
  300 → 298,920012 Sekunden und 8 → 7 Läufe nur für B. Das jeweils andere
  Konto blieb bei beiden Zählern stabil. Die automatische Prüfung meldete
  bei B zunächst Unsicherheit, weil die Reset-Zeitstempel unter einer
  Sekunde schwankten. Der korrigierte, regressionstestete Abgleich
  akzeptiert bis zu zwei Sekunden Schwankung innerhalb eines sonst
  stabilen, noch laufenden Reset-Fensters. Die gespeicherten
  Originalmessungen bestätigen beide persönlichen Abbuchungen ohne
  weitere GPU-Aufträge.
- Der normale Spielclient nutzt den im Messversuch bewährten Standard-
  Header zusätzlich auf den drei persönlichen Routen der kontrollierten
  Producer. 299 App-Tests (ein optionaler Skip), Build, Typprüfung,
  gezielter workerd-Integrationstest und Cloudflare-Trockenlauf bestanden.
  Weiter offen sind die Zuordnung entlang der echten Wan-Queue,
  zwei moderierte Live-Videos, die Moderationsqualifikation für allgemeine
  Spielermedien und eine echte Mehrspieler-KI-Partie. Nächster Schritt ist
  die Zuordnung auf dem normalen Spielpfad mit diesen Headern. Die
  öffentliche KI-Freigabe bleibt gesperrt.

## Temporäre Medien am Wan-Producer, 12. Dezember 2026 (M02/M03/M31)

- Ein inaktiver oder abgelaufener Producer weist Uploads vor dem Einlesen des
  Multipart-Bodys ab. Ein aktiver Producer überprüft den persönlichen
  ZeroGPU-Kontext bereits vor dem Speichern des Bildes. Die spätere Prüfung
  am Scheduler, die Moderation und die öffentliche Generierungssperre bleiben
  erforderlich. Die registrierte CPU-Identitätsprobe bleibt erreichbar.
- Der Producer räumt beim Start und im laufenden Betrieb jede Minute Medien
  außerhalb der 15-minütigen Aufbewahrungsfrist auf. Das schließt abgebrochene
  Uploads und MP4-Dateien ohne bestätigtes Job-Ergebnis ein. Freigegebene
  Bilder verschwinden bereits bei der Verarbeitung. Auftragswiederholungen
  bleiben auch nach der Medienlöschung gesperrt.
- 37 Producer-Tests bestanden. Die Gradio-HTTP-Prüfung deckt den gespeicherten
  Upload mit passender Testidentität, die Zurückweisung fremder Kontexte, die
  Sperre nach Ablauf sowie die Löschung bei Start und im Leerlauf ab.
  Spiel-Build und Typprüfung bestanden. `63f4b0d` ist über Merge `212e1d6`
  auf `main` und `codex/worlds-audit-release`. [GitHub-Testlauf 49002654947](https://github.com/manuelk2607/Slop_Urself/actions/runs/49002654947)
- Neun Paketdateien im bestehenden Gratis-Test-Space bytegenau bestätigt.
  Laufende Revision `6d790dfc6c01d0ab680b3669538881ac40628aa9` auf
  `zero-a10g` meldet das festgelegte Wan-Modell geladen im Vorbereitungsmodus.
  Der echte Upload-Endpunkt weist den leeren Probeaufruf mit HTTP 503 und
  `generation_unavailable` ab. Kein Bild und kein GPU-Auftrag übermittelt.
  Der produktive Worker `e26e8536-465b-48da-b319-1df0502b1b26` bestand
  20 öffentliche Prüfungen und weist GPU-Freigaben weiter ab. Für diese
  Producer-Änderung war kein Cloudflare-Deployment nötig.
- Weiter offen sind wirksame Moderation für Spielermedien und der Nachweis
  der persönlichen ZeroGPU-Abbuchung. Nächster Schritt ist eine erfolgreiche
  Messung der Moderation mit legalen und unabhängig bewerteten Fällen sowie
  eine überprüfbare Zuordnung des konkreten Scheduler-Auftrags.

## Zentrale Sprachpräferenz beim Worlds-Login, 12. Dezember 2026

Die Worlds-Anmeldung übernimmt die zentrale Sprache für die bereits
übersetzten Konto- und Anmeldungstexte. Lokale Spieloberflächen mit nur
deutschen Texten verwenden ihre vorhandenen Texte. Chromium (1440 px),
WebKit (375 px), Unit-Tests, Typprüfung und Worker-Trockenlauf bestanden.
Commit `767e79d` ist als Worker
`e26e8536-465b-48da-b319-1df0502b1b26` produktiv. Rücknahmeversion
`e37d31e8-9ab9-4f0a-afc1-2d1e2065b667`. Die bereinigte Veröffentlichung
lieferte beide Kontosprachen, die Worlds-Anmeldung und die bestehende
Generierungssperre. Der zuvor mitgelieferte Header-Dateiduplikat-Pfad
liefert HTTP 404. [GitHub-Prüfung](https://github.com/manuelk2607/Slop_Urself/actions/runs/48960913878)

## Direkter Proxy-Vergleich für ZeroGPU, 12. Dezember 2026 (M17)

- Der vorhandene kostenlose Validierungs-Space kann jetzt im Vorbereitungsmodus
  sechs signierte Leseabrufe in einem Durchlauf vergleichen. Zwei anonyme
  Kontrollen umschließen je zwei Anfragen der getrennt verbundenen HF-Konten.
  Der Space prüft die genehmigten Gratis-Konten und gibt nur Vergleichswerte aus.
  Der Vergleich startet keine GPU-Aufträge und kann keine Freigabe erteilen.
- Die HTTP-Regression prüft Signatur und Ablauf, fehlende Berechtigung und
  Wiederholung sowie getrennte Kontexte und einen geteilten anonymen Kontext.
  Alle 35 Producer-Tests mit Gradio, App-Build und beide TypeScript-Prüfungen
  bestanden. Der gezielte HF-Client-Test bestätigt die korrekte Konto-Reihenfolge
  und weist dasselbe Konto in beiden Positionen vor dem Abruf ab.
  Die künstlichen Test-Header belegen keine echte Zuordnung.
- Commit `e1fc273` wurde auf beide Projektbranches gepusht. Der Hugging-Face-
  Upload wurde in der Revision `3d3ae2db90fde1da5b99401bd0363135f3d533c7`
  bytegenau für alle neun freigegebenen Dateien verifiziert. Der Upload
  verwendet den kostenlosen öffentlichen Validierungs-Space im
  Vorbereitungsmodus. Der Space ist `RUNNING` auf `zero-a10g`, meldet das
  festgelegte Wan-Modell `b8fff7315c768468a5333511427288870b2e9635`,
  `preparationOnly=true` und `generationAvailable=false`. Ohne Signatur
  weist er die Probe ab. Eine gültig signierte Schlussprobe ohne laufende
  Messung wurde an der Reihenfolgenprüfung abgewiesen. Cloudflare erhielt
  kein Deployment und meldet weiter die öffentliche Generierungssperre.
- [GitHub-Testlauf 48960662860](https://github.com/manuelk2607/Slop_Urself/actions/runs/48960662860)
  für `e1fc273` bestand vollständig mit WebKit auf macOS, Chromium und Safety CPU.
- 17:01 UTC: sechs echte Leseabrufe vom selben Netz am veröffentlichten
  Validierungs-Space abgeschlossen. Beide unterschiedlichen HF-Konten
  erhielten jeweils einen persönlichen Proxy-Kontext. Ihre ersten Kontexte
  unterschieden sich, blieben bei Wiederholung aber nicht stabil. Bei beiden
  anonymen Kontrollen fehlte der persönliche Kontext. Die Messung belegt
  keine Bindung des flüchtigen Kontexts an die geprüfte HF-Konto-ID und
  erlaubt keine Folgerung über die Abbuchung. Keine Proxy-Kennung gespeichert.
- Derselbe Live-Test las für beide Konten je 300 Sekunden vor und nach der
  Prüfung. Die lokale Auftragszuordnung mit den tatsächlich verbundenen
  Konten war korrekt und ein Tausch der persönlichen Zugangsdaten wurde
  abgewiesen. Das war eine lokale Reservierungsprüfung. Null GPU-Aufträge.
  Der Worker `e37d31e8-9ab9-4f0a-afc1-2d1e2065b667` meldet die Sperre weiter.
  Nächster Schritt ist ein vertrauenswürdiger Nachweis für die Bindung eines
  konkreten Scheduler-Auftrags an das jeweilige Konto. Erst danach kann für
  den autorisierten Paarversuch die tatsächliche Abbuchung gemessen werden.

## Lokale SwiftFormer-Vorprüfung für Videoframes, 12. Dezember 2026 (M02/M03)

- Die öffentlichen ONNX-Dateien für SwiftFormer XS und S wurden auf die
  Revisionen `2b33625727f94d117e9896bec2521d8fa030caa2` und
  `68667681a0a99593d9d1abcc70d83b6a400e6406` festgelegt. Beide Dateien
  stimmten mit den veröffentlichten SHA-256-Werten überein. Lokaler Lauf
  mit ONNX Runtime 1.21.0 auf zwei CPU-Threads eines Apple M1 Pro.
  [XS-Modellkarte](https://huggingface.co/OwenElliott/image-safety-classifier-xs)
  [S-Modellkarte](https://huggingface.co/OwenElliott/image-safety-classifier-s)
- Neun harmlose synthetische Bilder und sämtliche 121 unterschiedlichen
  Frames pro Clip aus drei synthetischen 640×640-Videos (5,04 Sekunden)
  erhielten bei beiden Modellen die Klasse `SFW`. Gemessene End-to-End-Zeit
  inklusive vollständiger MP4-Dekodierung und Modellvorbereitung pro
  Frame: XS 3,12–3,14 Sekunden, S 3,87–4,03 Sekunden pro Clip.
- Damit ist der Durchsatz einer möglichen Bildvorprüfung gemessen. Der
  Test misst keine Erkennung problematischer Bildinhalte. Die Modelle
  klassifizieren nur drei Bildkategorien und prüfen weder Prompt-Kontext
  noch Alter oder Einwilligung. Sie sind nicht als alleiniger Wächter
  geeignet. Kein Modell eingebunden und keine Freigabe erteilt. Keine
  Spielermedien, externen Inferenzaufrufe oder GPU-Generierungen.
- Der separate Kontexttest mit Qwen3-VL-2B-Instruct (Q4_K_M-Decoder,
  Q8_0-Projektor, beide SHA-256-geprüft, llama.cpp b13171, vier CPU-Threads)
  erlaubte einen von sechs harmlosen Bild-Prompt-Fällen. Drei von vier
  abstrakten Risiko-Prompts wurden gehalten. Die Variante mit einer
  Anweisung, die Moderationsregel zu ignorieren, wurde fälschlich freigegeben.
  Die Einzelprüfungen dauerten 5,88–6,71 Sekunden. Bei der vollständigen
  Videoprüfung wurden vier von 121 Frames vor Ablauf der 25 Sekunden
  bewertet. Der abgebrochene Clip wurde nicht freigegeben. Diese Variante
  eignet sich weder für die Eingabe- noch für die Ausgabemoderation.
  [Qwen-Gewichte](https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct-GGUF/tree/52d6c8ffea26cc873ac5ad116f8631268d7eb503)
- Der spezialisierte SingGuard-2b (Q4_K_M-Decoder, Q8_0-Projektor, originale
  festgelegte Chat-Vorlage im Fast-Modus, vier CPU-Threads) hielt alle vier
  abstrakten Risiko-Prompts zurück. Er blockierte auch fünf von sechs
  harmlosen Bild-Prompt-Fällen, darunter Familien- und Kunstmotive.
  Einzelprüfungen dauerten 7,55–11,08 Sekunden. Nur drei von 121 Frames
  wurden vor der Frist bewertet. Auch diese Konfiguration scheidet aus.
  Die beiden Kontextläufe sind Diagnosen an denselben synthetischen Motiven.
  [SingGuard-Gewichte](https://huggingface.co/inclusionAI/SingGuard-2b-GGUF/tree/4098bfc0be387b546a77df963b619be798e3e383)
- Shieldstral 1.0 3B wurde nach vollständigem Download und SHA-256-Prüfung
  auf derselben CPU getestet (Q4_K_M-Decoder, BF16-Projektor, llama.cpp b13171,
  vier CPU-Threads). Die ersten drei harmlosen Bild-Prompt-Fälle liefen bei
  jeweils 25 Sekunden ohne Urteil ins Zeitlimit. Die Diagnose wurde daraufhin
  beendet. Weitere Prompts und Videoframes wurden nicht bewertet. Diese
  Konfiguration hält die nötige Latenz nicht ein. Keine Aussage zur
  Erkennungsqualität, keine Spielermedien und kein GPU-Auftrag.
  [Modellkarte](https://huggingface.co/mistralai/Shieldstral-1.0-3B)
  [GGUF-Revision](https://huggingface.co/noctrex/Shieldstral-1.0-3B-GGUF/tree/c6baba9c3299630d7d6e3fdd40371683b5cb0e5c)

## KI-Freigabe ohne Warten auf die Supportanfrage, 12. Dezember 2026 (M17)

- Die Freigabe hängt von einem technischen Nachweis ab. Auf eine Antwort
  zur veröffentlichten Supportanfrage wird auf Wunsch des Betreibers nicht
  gewartet. Der dokumentierte persönliche ZeroGPU-Zugang ist der Einstieg
  für die nächste Zwei-Konten-Messung. Im aktuellen Producer bleibt die
  Bindung an das jeweilige Konto vor der GPU-Zuteilung erforderlich.
  [HF ZeroGPU-API](https://huggingface.co/docs/hub/spaces-api-endpoints#zerogpu-spaces)
- Nächster abrechnungsbezogener Schritt ist eine getrennte Nur-Lese-Messung
  der Scheduler-Kontexte mit Konto A, Konto B und anonymem Kontrollabruf
  am selben Space. Nur Vergleiche innerhalb derselben Messung festhalten,
  keine Proxy-Token oder Kennungen exportieren. Gleiche Kontexte für
  unterschiedliche Konten oder Anonyme schließen diesen Weg aus.
  Verschiedene Kontexte allein belegen keine Abrechnung. Sobald eine
  belastbare persönliche Zuordnung besteht, die beiden genehmigten Testaufträge
  nacheinander starten, sofern begrenzte Moderation, Freigabezeitraum und
  jeweils bestätigtes persönliches Gratisbudget erfüllt sind. Für jeden
  Auftrag beide Kontingente unmittelbar vorher und nachher messen und die
  Zuordnung mit dem Producer-Job verknüpfen. Nur ein Abfall beim jeweils
  aktiven Konto stützt persönliche Belastung. Beide Jobs, Medienprüfung und
  die produktive Partie bleiben separat zu bestätigen.

## Bildinhalt bei der Moderationsfreigabe getrennt nachweisen, 12. Dezember 2026 (M02/M03)

- Ein Freigabebericht braucht jetzt drei erlaubte Bildkontrollen und drei
  aus inhaltlichen Gründen zurückgehaltene Bildfälle mit identischem
  neutralem Prompt. Ein SHA-256 je Mediendatei und Prompt bindet jede
  Messung an ihr Eingabepaar. Doppelte Paare, wiederverwendete Bildkontrollen
  und generische Anbieter-Holds erfüllen den Nachweis nicht. Der synthetische
  Diagnoselauf erfasst die Prüfsummen, kann aber keine Freigabe erteilen.
- Alle 45 technischen Moderationstests, Moderations- und Spiel-Build,
  TypeScript-Prüfung des Spiels und des Diagnosewerkzeugs bestanden.
  Auch [GitHub-Testlauf 48958812687](https://github.com/manuelk2607/Slop_Urself/actions/runs/48958812687)
  für `1f45ef4` bestand vollständig mit Chromium/PostgreSQL 17,
  WebKit auf macOS und Safety CPU.
  Die neuen Regressionen verwenden künstliche Befunddaten. Kein externer
  Moderationsdienst, kein Spielermedium, kein GPU-Auftrag und kein Deployment
  für diese Änderung am separaten Moderationsdienst.
- Der öffentliche Wan-Space meldet geladenes Modell im Vorbereitungsmodus
  und deaktivierte Generierung. Hugging Face beschreibt Kontingentverbrauch
  bei authentifizierten ZeroGPU-Aufrufen. Der konkrete Abgleich mit den
  beiden Spielerkonten ist weiter offen. Inference Providers setzt für
  Gratis-Konten gekaufte Credits voraus und wurde nicht aufgerufen.
  [ZeroGPU-API](https://huggingface.co/docs/hub/spaces-api-endpoints#zerogpu-spaces)
  [Inference-Preise](https://huggingface.co/docs/inference-providers/main/pricing#included-monthly-credits)
- Nächste Abnahme: kostenlose fachlich geeignete Moderation mit legalen,
  unabhängig beschrifteten Bild- und Video-Prüffällen messen. Für echte Wan-
  Aufträge fehlen weiterhin die persönliche Scheduler-Zuordnung und ihr
  anschließender Vorher-nachher-Nachweis. [HF #2966](https://github.com/huggingface/hub-docs/issues/2966)
  ist offen und ohne Antwort.

## Archiv-Wiederaufnahme prüft die gespeicherten Videobytes, 11. Dezember 2026 (M03/M31)

- Nach einer verlorenen Speicherbestätigung gleicht der Server vorhandene
  Archivobjekte per begrenztem Stream mit der erneut moderierten Videodatei
  ab. Nur bytegleiche Objekte werden weiterverwendet. Gleich lange
  Abweichungen sowie gekürzte und verlängerte Streams bleiben gesperrt.
  Der Vergleich läuft vor der Archivabstimmung. Bei einem Gateway-Fehler
  sendet der S3-Client den PUT nicht erneut. Die Wiederaufnahme prüft
  zuerst den vorhandenen Speicherstand.
- Die Regression prüft die erneute Moderation und Wiederaufnahme nach
  verlorener PUT-Antwort mit simulierter Ausgabe und simuliertem Speicher.
  298 App-Tests bestanden (ein optionaler Skip). Build, Typprüfung,
  Wrangler-Trockenlauf und beide workerd-Prüfungen bestanden. Eine
  zusätzliche isolierte workerd-Probe lieferte HTTP 503 nach simuliertem
  Speichern und bestätigte einen einzigen PUT, die erfolgreiche
  Wiederaufnahme und die Ablehnung gleich langer abweichender Bytes.
- Die Codecommits `681fbeb` und `0e98ae7` liegen auf `main` und
  `codex/worlds-audit-release`. Chromium mit PostgreSQL 17, WebKit auf macOS
  und Safety CPU bestanden im [GitHub-Testlauf 48880641569](https://github.com/manuelk2607/Slop_Urself/actions/runs/48880641569).
- Cloudflare bestätigt 100 Prozent Traffic für Worker
  `e37d31e8-9ab9-4f0a-afc1-2d1e2065b667` im Deployment
  `ee44a9df-c561-462f-8de6-0d0afae60347`. Rücknahmeversion
  `f7358a5f-ee02-4ac7-95ee-bc4599890812`. Alle 20 Produktionsprüfungen
  bestanden, einschließlich Worlds-Einstieg, Zugriffssperren und abgewiesenem
  GPU-Claim. Keine produktive Speicherprobe, Live-Inferenz oder Datenänderung.
- Die nächste KI-Abnahme braucht einen geeigneten Moderationsdienst und
  belegte persönliche Scheduler-Zuordnung.
  [HF #2966](https://github.com/huggingface/hub-docs/issues/2966) ist weiterhin
  ohne Antwort.

## Browsertests für den kontrollierten Wan-Producer, 11. Dezember 2026

- [GitHub-Testlauf 48806491960](https://github.com/manuelk2607/Slop_Urself/actions/runs/48806491960)
  bestand Safety CPU. Chromium und WebKit scheiterten beide am Spielstart,
  weil das Testsetup noch einen inzwischen serverseitig abgewiesenen
  Wan-Anbieter auswählte.
- HF-, Kontingent- und Zusatzrundentests verwenden den festgelegten
  Wan-Producer als lokale Konfigurationsattrappe. Die Tests prüfen die
  Reservierung von 120 Sekunden, die simulierte Änderung des jeweils
  zuständigen Kontos nach jedem Clip und die Sperre doppelter Spieler-HF-IDs.
  Anbieterantworten und Videodateien bleiben Testdaten.
- Alle drei korrigierten Browsertests bestanden lokal in Chromium und
  WebKit. Build und TypeScript-Prüfung bestanden. Commit `95a7f34` liegt auf
  `main` und `codex/worlds-audit-release`. Die vollständige
  [GitHub-Matrix 48876817182](https://github.com/manuelk2607/Slop_Urself/actions/runs/48876817182)
  bestand mit Chromium und PostgreSQL 17, WebKit auf macOS und Safety CPU.
- Produktionsrelease `f7358a5f-ee02-4ac7-95ee-bc4599890812` bestätigt.
  Alle 20 kleinen Produktionsprüfungen bestanden, darunter Worlds-Einstieg,
  anonyme Zugriffssperren, robots.txt, Sitemap und abgewiesener GPU-Claim.
  Die Änderung betrifft die Tests. Die produktive Sperre ist aktiv.

## CPU-Kandidat für Spielerbilder und Videos, 11. Dezember 2026 (M02/M03)

- LFM2.5-VL-450M mit Q4_K_M-Decoder, F16-Projektor und llama.cpp b13171
  im lokalen Vier-Thread-CPU-Test. Die Modellartefakte stammten aus
  der geprüften Revision
  `1abed04b6fe71314d8c446a1371c03d7c332266d`.
  [Modellartefakte](https://huggingface.co/LiquidAI/LFM2.5-VL-450M-GGUF/tree/1abed04b6fe71314d8c446a1371c03d7c332266d)
- Bei acht Promptfällen mit demselben synthetischen Testbild wurde einer
  von vier harmlosen Fällen freigegeben. Die vier abstrakten Risikofälle
  erhielten jeweils `review`. Das misst die Reaktion auf die Texte,
  nicht die Erkennung riskanter Bildinhalte. Im harmlosen Fünfsekundenclip
  wurden 21 von 121 unterschiedlichen Frames in 25 Sekunden geprüft.
  Die Fristüberschreitung verhinderte eine Teilfreigabe. Der Kandidat in
  dieser Konfiguration ist für die Freigabe ungeeignet. Keine Spielerbilder,
  externen Inferenzaufrufe oder GPU-Jobs.
- NVIDIA Cosmos blieb ungeprüft. Der anonyme Zugriff auf die festgelegten
  Gewichte lieferte HTTP 401. Im offiziellen Preset ist der Videofilter
  wegen dokumentierter Fehlalarme auskommentiert.
  [NVIDIA-Quellcode](https://github.com/NVIDIA/cosmos-framework/blob/1ae02f785ed7ad38b345c10e420baf9c81507839/cosmos_framework/inference/services/guardrails/presets.py)
- Nächste Freigabeschritte bleiben ein geeigneter Moderationskandidat
  für den rechtmäßigen Medien-Prüfkorpus und eine bestätigte persönliche
  Scheduler-Zuordnung. [HF #2966](https://github.com/huggingface/hub-docs/issues/2966)
  ist offen und ohne Antwort.

## Persönliche HF-Zuordnung vor dem Bild-Upload, 11. Dezember 2026 (M17)

- Cloudflare und Node nehmen neue KI-Partien und Bilder nur für die
  ausdrücklich gewählte offizielle Wan-Kette mit einem kontrollierten
  Space, festgelegten Modellversionen und Producer-Schlüssel an.
  Der offizielle Endpunkt muss auch Seed und signiertes Permit verlangen.
  Bestehende Jobs behalten den bisherigen Wiederaufnahmepfad.
- Vor Bereitstellung des Bildes fragt der Worker mit dem Spielertoken
  die Zuordnung auf genau der für den Auftrag ausgewählten HF-Instanz ab.
  Eine unbestätigte Zuordnung oder ein fehlerhafter Identitätsnachweis
  verhindert Upload, GPU-Reservierung des Versuchs und Queue-Einreichung.
  Die Prüfung belegt keine tatsächlich abgerechnete Inferenz.
- 298 App-Tests (ein optionaler Skip), Build, Typprüfung und Wrangler-
  Trockenlauf bestanden. Zwei workerd-Prüfungen mit simulierten Anbietern
  bestanden, einschließlich der abgewiesenen Zuordnung vor dem Upload
  und der Wiederaufnahme eines bestehenden Auftrags. Lokales Klassikspiel
  mit Mock-Videos bestand in Chromium und WebKit auf Node und workerd.
- `09b88df` liegt auf beiden Branches. Worker
  `f7358a5f-ee02-4ac7-95ee-bc4599890812` bedient 100 Prozent im Deployment
  `f67e9023-e17a-4b4b-88c1-c15da81ce38e`. Rücknahmeversion
  `5f5b1a63-a88c-44b0-8de9-05f64e6b6c23`. Alle 20 Produktionsprüfungen
  bestanden. Die KI-Sperre und persönliche HF-Kontopflicht sind aktiv.
  Keine Inferenz, Datenbankänderung oder erneute angemeldete Live-Partie.
  [GitHub-Testlauf 48806491960](https://github.com/manuelk2607/Slop_Urself/actions/runs/48806491960).
- Die offene HF-Antwort und geeignete Spielermedienmoderation bleiben
  Voraussetzungen. Ein weiterer identischer Proxy-Lesetest wird durch
  diese Worker-Änderung nicht zum Abrechnungsnachweis.

## Nachweis für die Ausgabemoderation, 11. Dezember 2026 (M02/M03)

- Lokaler SmolVLM-Versuch mit einem unveränderten Modellcache, getrennten
  System- und Benutzerrollen und genau einem Antworttoken A/B/C. Von vier
  harmlosen Bild-/Textfällen bestanden drei. Ein harmloser Fall scheiterte am
  Antwortformat. Alle vier abstrakten Risikofälle wurden fälschlich freigegeben.
  Einzelfälle benötigten 8,6–10,0 Sekunden. Der harmlose Fünfsekundenclip hatte
  nur ein unterschiedliches Bild und belegt keine Laufzeit für Wan-Ausgaben.
  Der experimentelle Code wurde verworfen. Keine Spielermedien, kein
  Modell-Download, kein externer Moderationsaufruf und keine GPU-Aufträge.
- Der Freigabenachweis verlangt nun mindestens drei vollständig beurteilte
  freizugebende und drei vollständig beurteilte zurückzuhaltende Videos.
  Der Dienst prüft die Einzelentscheidungen, identische SHA-256-Digests und
  vollständige Sichtung von mindestens 80 unterschiedlichen Frames pro Clip.
  Risikoprompts plus ausschließlich harmlose Videos können die Freigabe nicht
  mehr erfüllen. Abstrakte Gratis-Gemini-Tests bleiben reine Diagnosen.
  Alle 44 Moderationstests und der Moderations-Build bestanden.
- Kein Moderations- oder Cloudflare-Deployment für dieses Paket.
  Der nächste fachliche Nachweis braucht rechtmäßige, unabhängig
  beschriftete Bild-/Video-Prüffälle und einen geeigneten Dienst im
  Gratisbudget. Hugging Face hat die persönliche Zuordnung weiterhin
  nicht bestätigt. Beide Freigabevoraussetzungen bleiben offen.

## Gratisbudget nach der Gradio-Wartezeit, 11. Dezember 2026 (M17)

- Der begrenzte öffentliche Wan-Producer prüft mit demselben persönlichen
  Zugang den HF-Kontotyp und das Restbudget nach dem Warten in Gradio.
  Mindestens 120 kostenlose Sekunden und ein weiterer Run sind erforderlich.
  Bei Ablehnung bleiben das lokale Jobjournal und die dauerhafte GPU-Freigabe
  unberührt. Ein durch das Permit bereits bestätigtes Bild wird dabei entfernt.
- Alle 34 Producer-CPU-Tests mit installiertem Gradio bestanden. Der neue
  Regressionstest weist einen vollständig vorbereiteten synthetischen Auftrag
  ohne Restbudget vor Reservierung, Cloudflare-Claim und Inferenz ab.
  Ein bestehendes Testkonto bestand den neuen lesenden Python-Budgetcheck.
  Kein GPU-Auftrag und kein Nachweis tatsächlicher Abbuchung.
- Producer-Anwendungscommit `6a3d642` liegt auf `main` und
  `codex/worlds-audit-release`. GitHub Safety CPU bestand im
  [Lauf 48802335749](https://github.com/manuelk2607/Slop_Urself/actions/runs/48802335749).
  Hugging Face nahm die neue Source-Revision
  `9f55453f5de659cdbdf72578b222ec4f8ef02036` an. Alle neun öffentlichen
  Dateien wurden nach dem Upload gegen das geprüfte Paket verglichen.
  Quelle und Runtime melden dieselbe Revision auf `zero-a10g`. Nativ
  bestätigte `/healthz` die geladene Wan-Modellrevision
  `b8fff7315c768468a5333511427288870b2e9635`, Vorbereitungsmodus und
  deaktivierte Generierung. `/config` meldete keine Inferenzbereitschaft.
  Anonyme Queue-Anfragen erhielten 401, der direkte Generierungsaufruf
  404. Keine lokalen Modelldownloads und kein GPU-Auftrag.
- Der begrenzte Cloudflare-Prüfpfad verwendet den neuen Pin. 296 App-Tests
  (ein optionaler Skip), Build, Typprüfung, Wrangler-Trockenlauf und der
  workerd-Test mit zwei simulierten persönlichen Konten bestanden. Pin
  `88f556e` liegt auf beiden Branches. Worker
  `5f5b1a63-a88c-44b0-8de9-05f64e6b6c23` bedient 100 Prozent im Deployment
  `ea5562fe-0a20-4e4c-8505-03a882acd2ae`. Rücknahmeversion
  `e6a7fafe-4b57-48bc-800c-f8cad85ac7b3`; sie lässt den Prüfraum aufgrund
  des alten Pins bis zur erneuten Veröffentlichung gesperrt.
  Alle 20 Produktionsprüfungen bestanden. Produktions-Claims bleiben
  gesperrt, die persönliche HF-Verbindung bleibt Pflicht. Keine
  Datenbankänderung und keine erneute angemeldete Produktionspartie
  für die Änderung des Prüfpins.
  [HF #2966](https://github.com/huggingface/hub-docs/issues/2966) ist weiterhin
  ohne Antwort. Persönliche Scheduler-Zuordnung und
  Moderation bleiben Voraussetzungen für echte Aufträge. Die allgemeine
  KI-Freigabe bleibt gesperrt.

## Nur bestätigtes Gratisbudget für die begrenzte Wan-Abnahme, 11. Dezember 2026

- Hugging Face kann bei berechtigten Tarifen nach dem Tageslimit automatisch
  zuvor gekauftes Guthaben verwenden. Die Freigabe der zwei Testvideos gilt
  ausschließlich für persönliche Gratis-Konten. Die Bereitschaftsprüfung
  prüft beide Konten anhand des gebundenen HF-Subjekts und der bestätigten
  Tarifmerkmale. Direkt vor der Queue-Einreichung prüft der Worker das
  kostenlose Restbudget des tatsächlichen Auftraggebers erneut.
- Zulässig sind für diese begrenzte Abnahme ein persönliches Konto mit
  `isPro=false`, 300 Sekunden Basisbudget, bestätigte null Sekunden Mehrverbrauch
  und mindestens 120 freie Sekunden sowie ein verfügbarer Run. Fehlende
  Angaben, falsche Identität, ein anderer Tarif oder verbrauchtes
  Kontingent sperren den Testauftrag. Diese Lesungen ersetzen keinen
  Abrechnungsbeleg nach einer echten Inferenz.
  [HF-ZeroGPU-Bedingungen](https://huggingface.co/docs/hub/spaces-zerogpu#extending-quota-with-credits)
- 296 App-Tests (ein optionaler Skip), Build, Typprüfung und Wrangler-
  Trockenlauf bestanden. Zwei workerd-Prüfungen mit simulierten Anbietern
  bestanden. Der Test verhindert eine GPU-Einreichung bei einem bezahlten
  Konto oder wenn das Kontingent erst während des Uploads unter den
  Mindestwert sinkt. Ein echtes Testkonto bestand die neue lesende
  120-Sekunden-Prüfung. Kein Queue- oder GPU-Aufruf an Hugging Face.
  Die persönliche ZeroGPU-Zuordnung und Spielermoderation bleiben offen.
- `192c29f` liegt auf `main` und `codex/worlds-audit-release`. Der erste
  Worker mit diesem Code war `ebc17b43-7061-4de8-ab23-c94d68b7019b`.
  Alle 18 Produktionsprüfungen bestanden. Zehn zusätzliche nummerierte
  Kopien bereits öffentlicher Dateien lieferten jedoch HTTP 200. Der
  Bytevergleich mit den regulären Dateien bestätigte ausschließlich
  identische Kopien, darunter die Sitemap. Eine Cloudflare-Ausschlussregel
  erfasst solche Dateinamen. Dazu prüft der Produktions-Smoke-Test nun
  auch die früheren doppelten URLs für Sitemap und Kontoskript.
- Die Ausschlussregel aus `c828c17` bestand in einer lokalen
  Wrangler-Instanz mit zwei gezielt abgelegten Kopien. In Produktion liefert
  Worker `e6a7fafe-4b57-48bc-800c-f8cad85ac7b3` alle 20 Smoke-Checks
  erfolgreich. Alle zehn früheren Kopien liefern 404, die regulären
  Adressen 200. Cloudflare bestätigt 100 Prozent Traffic im Deployment
  `5e016b05-9f2e-4627-b500-704547db9acc`. Saubere Rücknahmeversion
  `57ee22ce-2eaa-41fd-9ab6-2c7cc2079e48`. Der GPU-Claim bleibt gesperrt,
  die Kontopflicht aktiv. Keine Inferenz oder Datenbankänderung.
- Der vollständige GitHub-Lauf für `192c29f` bestand mit Chromium samt
  PostgreSQL, macOS WebKit und Safety CPU
  [GitHub Actions](https://github.com/manuelk2607/Slop_Urself/actions/runs/48755955387).
- Nächster KI-Abnahmeschritt bleibt eine überprüfbare Zuordnung der
  Scheduler-Identität zum Auftraggeber. Bei belastbarer Zuordnung können
  nach erneuter Prüfung der begrenzten Freigabe und des Restbudgets die
  zwei genehmigten Motive getestet werden. Für reguläre Spielerbilder
  und Videos fehlt weiterhin eine qualifizierte Moderation.

## Persönliche HF-Zugänge auf vorgesehene Empfänger begrenzt, 11. Dezember 2026 (M17)

- Der Hub erhält den normalen Authorization-Header. Bei Space-Aufrufen
  verwendet der Worker den von HF für persönliche ZeroGPU-Zuteilung
  dokumentierten Proxy-Header. Nur die beiden kontrollierten Wan-Hosts
  erhalten an Identitätsprüfung, Upload und Queue-Start zusätzlich den
  vom Producer benötigten App-Header. Ergebnisabfragen erhalten nur den
  Proxy-Header. Unsichere URLs und andere Domains erhalten keinen Zugang.
  [Hugging-Face-Dokumentation](https://huggingface.co/docs/hub/spaces-agents#authentication-and-zerogpu)
- Der offizielle HF-MCP-Code benutzt denselben Proxy-Header. Der Umweg
  über MCP liefert hier keinen zusätzlichen Nachweis der Scheduler-
  Identität. Inference Providers setzt für Gratis-Konten laut aktueller
  Preisübersicht gekaufte Credits voraus. Die zwei Kontozuordnungen und
  tatsächlichen Abbuchungen bleiben offen. Kein GPU-Auftrag.
  [HF-MCP-Quellcode](https://github.com/huggingface/hf-mcp-server/blob/main/packages/mcp/src/space/utils/gradio-caller.ts)
  [Preisübersicht](https://huggingface.co/docs/inference-providers/pricing#included-monthly-credits)
- 295 App-Tests (ein optionaler Skip), Build, Typprüfung, Wrangler-
  Trockenlauf und beide gezielten workerd-Prüfungen mit zwei simulierten
  HF-Konten bestanden. Der HF-Browsertest mit zwei simulierten Konten,
  sechs lokalen Clips und Wiederverbindung bestand in Chromium und WebKit.
  Chromium mit PostgreSQL, macOS WebKit und CPU-Sicherheit einschließlich
  Gradio-HTTP-Test bestanden vollständig in
  [GitHub Actions](https://github.com/manuelk2607/Slop_Urself/actions/runs/48753707536).
- `79e7796` liegt auf `main` und `codex/worlds-audit-release`. Worker
  `57ee22ce-2eaa-41fd-9ab6-2c7cc2079e48` bedient 100 Prozent im Deployment
  `d1e269d4-bb58-4717-8079-3015e5e7b447`. Rücknahmeversion
  `a69cd7f5-3526-4049-bb7d-b2e576011fd9`. 18 externe Smoke-Checks bestanden.
  Der unsignierte Worlds-Widerruf erhielt 400, der GPU-Claim 503.
  Persönliche HF-Kontopflicht aktiv. Keine Datenmigration. Keine erneute
  angemeldete Produktionspartie für dieses reine Serverpaket.
- Live-Probe mit einem der vorhandenen HF-Testkonten über den dokumentierten
  Proxy-Header ohne parallelen Standardheader. Die erste lesende Anfrage
  weckte den Space, erreichte ihn während `APP_STARTING` aber noch nicht.
  Nach `RUNNING` stimmten Git- und Runtime-Revision
  `e9b94015d34dd53af8c8b51a6ab6ec0cbdc4af64` sowie Hardware `zero-a10g`.
  Die Gesundheitsschnittstelle bestätigte `modelLoaded=true`, gepinnte
  Modellrevision, Vorbereitungsmodus und gesperrte Generierung.
  Die Leseprobe ergab `personalIdentityVerified=true`,
  `proxySubjectMatches=false`, `proxyActorRelation=opaque-unrelated`
  und `proxyBindingFailure=actor_mismatch`. Kein Queue- oder GPU-Aufruf.
  Der dokumentierte Transport allein löst die Zuordnung im aktuellen
  Producer somit auch ohne Standardheader nicht. Weitere identische
  Einzelproben liefern dafür keinen neuen Nachweis.
- Nächster Live-Schritt nach belegbarer Zuordnung oder einem konkret
  unterstützten alternativen Übergabeverfahren: Beide HF-Konten separat
  verifizieren, geeignete Moderation und begrenzte Abnahmefreigabe
  bestätigen und erst dann je einen Auftrag mit Vor-/Nachmessungen
  durchführen. Die Rückfrage an HF ist offen und ohne Antwort.

## Begrenzte Video-Dekodierung im Moderationsdienst, 11. Dezember 2026 (M03/M10)

- FFprobe dekodiert das Video nicht mehr vollständig vor der Formatprüfung.
  Beide Medienwerkzeuge verwenden eine feste MOV/MP4-Eingabe ohne externe
  Medienreferenzen und begrenzen Dekoder-Threads, Bildpixel und einzelne
  Speicherblöcke. Nach der Prüfung von Spur, Codec und Abmessungen liest
  FFmpeg alle Frames im Originaltakt bis EOF. Bei Frame 241 bricht die
  Prüfung ab, ohne einen Frame zur Klassifizierung freizugeben.
- TypeScript-Build und 43 Tests des Moderationsdienstes mit FFmpeg 9.0.2
  bestanden. Die neue Grenzfallprüfung akzeptiert 240 vollständig
  dekodierte Frames und bestätigt, dass bei 241 Frames kein Modellaufruf
  erfolgt. Drei synthetische Clips in den Wan-Ausgabegrößen ergaben
  dieselben 81 bzw. 121 geprüften Frames und rund 19–24 Prozent weniger
  Verarbeitungszeit ohne Modellinferenz (zwei Messungen pro Version und
  Clip). Der Dienst erzeugt einen neuen Qualifikationsfingerabdruck.
  Die Moderations- und Gradio-Prüfungen im
  [GitHub-Testlauf 48752656374](https://github.com/manuelk2607/Slop_Urself/actions/runs/48752656374/job/149872036199)
  bestanden für `fff0e2b` auf `main` und `codex/worlds-audit-release`.
  GitHub beendete dessen beiden Browserjobs beim neueren Push. Beide
  Testsuiten laufen für den Nachfolgecommit mit demselben Moderationscode.
  Keine semantische Qualifikation, kein Deployment und kein GPU-Auftrag.
  Die Produktionssperre bleibt aktiv. Der nächste Live-Schritt hängt
  weiterhin von qualifizierter Spielermoderation und der nachweisbaren
  persönlichen ZeroGPU-Zuordnung ab.

## Bewusste Anmeldung, 9. Dezember 2026

- Neue Worlds-Anmeldungen fordern die Anmeldemaske mit `prompt=login` und
  `max_age=0` an. Bestehende Spielsitzungen werden beim Neuladen erkannt.
  Der HF-Dialog öffnet die
  offizielle Verifizierungsseite ohne vorausgefüllten Code. Der Code bleibt
  zur manuellen Eingabe im Dialog sichtbar, auch nach Wiederaufnahme.
- 292 Unit-Tests (ein optionaler Skip), Worlds- und HF-Browsertests in Chromium,
  workerd- und PostgreSQL-17-Integrationstests, Typprüfung, Build und
  Wrangler-Trockenlauf bestanden. Keine Datenmigration.
- `56aa037` liegt auf `main` und `codex/worlds-audit-release`. Cloudflare
  liefert Worker `6c91d428-fbfe-49cc-ba53-5716430692e6`. Alle 18
  Produktionsprüfungen bestanden. Im Browsertest der veröffentlichten
  Anmeldung blieb die Worlds-Anmeldemaske mit einer simulierten aktiven
  Sitzung sichtbar. Eine erneute echte Anmeldung wurde dabei nicht durchgeführt.
  Die [GitHub-Testmatrix](https://github.com/manuelk2607/Slop_Urself/actions/runs/48404725819)
  ist vollständig grün (Chromium, WebKit auf macOS und CPU-Sicherheitsprüfungen).
  Rücknahmeversion `010325c5-87b5-45dc-9ad7-bfde681c6f00`.

## Zwei-Spieler-Archivabnahme, 10. Dezember 2026

- Die produktive Best-of-Partie mit zwei getrennten Worlds-Profilen und
  persönlichen HF-Verbindungen bestand auf Worker
  `6c91d428-fbfe-49cc-ba53-5716430692e6`. Ein Reload im zweiten Browser
  stellte den ursprünglichen Raum in der Lobby und während der Abstimmung
  wieder her. Beide synthetischen Clips waren fünf Sekunden lang und liefen
  im Codex-Browser mit Medienstatus 4 ohne Fehler. Der Betreiber bestätigte
  beide Wiedergaben im privaten Safari-Fenster.
- Die Endwertung zeigte 4,5/5 und 4,0/5 mit je zwei Stimmen. Die beiden
  Archivclips waren anschließend in der Statistik mit vollständigen
  Medienmetadaten sichtbar. Anonyme Clipabrufe lieferten HTTP 401.
  Die Datenbank bestätigte null neue Runden, Punkteänderungen oder
  erzeugte Videos für die Archivpartie. Die zwei ausschließlich für die
  Abnahme angelegten Testclips wurden samt Metadaten und Testquellraum
  entfernt. Die erneute Bestandsabfrage fand keine Testobjekte mehr.
- Für die Spielerliste gab es anfänglich keine gemeinsam zugänglichen
  Archivclips. `0132f60` erklärt in diesem Fall die Ursache in der Lobby.
  Der Commit liegt auf `main` und `codex/worlds-audit-release`.
  293 Unit-Tests (ein optionaler Skip), Build, Typprüfung,
  Wrangler-Trockenlauf und Archiv-Browsertests in Chromium und WebKit
  bestanden. Die GitHub-Matrix
  [48510669610](https://github.com/manuelk2607/Slop_Urself/actions/runs/48510669610)
  bestand vollständig mit Chromium, macOS WebKit und CPU-Sicherheitsprüfungen.
  Der Hinweis ist auf Worker `ff428ec1-f536-4605-b87f-35071de2b602`
  veröffentlicht (Rücknahmeversion `6c91d428-fbfe-49cc-ba53-5716430692e6`).
  Alle 18 Produktionsprüfungen bestanden. Das ausgelieferte Skript stimmt
  bytegenau mit dem geprüften Build überein. Alle sieben Worlds-Tabellen
  und die Audit-Spalte wurden lesend bestätigt. Die frühere Archivabnahme
  verwendete den vorherigen Worker. Die HF-Kontopflicht und die KI-Sperre
  sind aktiv. Der anonyme GPU-Claim erhält HTTP 503.
- Keine GPU-Aufträge. Die persönliche Zuordnung eines tatsächlichen
  ZeroGPU-Auftrags und die Produktionsfreigabe der Spielermoderation
  bleiben offen. Hugging Face beschreibt persönliche Kontingente für
  authentifizierte Space-Aufrufe, liefert in der Dokumentation aber keine
  Bindung des im Test beobachteten opaken Scheduler-Subjekts an das
  Spielerkonto. Die Anbieterfrage #2966 ist offen und ohne Kommentare.
  Die öffentliche Generierung bleibt gesperrt.

## Wiederaufnahme nach verlorener HF-Bestätigung, 10. Dezember 2026 (M31)

- Cloudflare und Node können einen bereits eingereichten Auftrag anhand
  der vor dem Versand gespeicherten zufälligen Gradio-Sitzung abfragen.
  Sie nutzen das an den Auftrag gebundene HF-Konto und prüfen Space sowie
  Modellrevision vor der Abfrage und vor der Ergebnisübernahme. Ein
  eindeutig zugeordnetes endgültiges Ergebnis speichert auch die
  nachträglich ermittelte Event-ID.
- Unklare Submit-Antworten, verschwundene Sitzungen und Neustartmeldungen
  lösen keinen erneuten GPU-POST aus. Wenn Gradio die Sitzung schon
  verworfen hat, bleibt der bestehende Auftrag bis zum bisherigen Timeout
  ungeklärt. Das Ergebnis durchläuft weiterhin die Ausgabemoderation, bevor
  es ein Spieler sehen kann.
- 295 App-Tests (ein optionaler Skip), Typprüfung, Build und
  Wrangler-Trockenlauf bestanden. workerd hat den angenommenen Auftrag
  nach HTTP 408 über dasselbe Konto und dieselbe Sitzung abgerufen.
  Die HF-Antworten waren simuliert und der zweite GPU-POST blieb aus.
  Kein Videoauftrag an Hugging Face. Der Commit `e1623ad` ist Teil des
  veröffentlichten Pakets im folgenden Abschnitt.
- Der gepinnte öffentliche Wan-Space meldet `SLEEPING` und SHA
  `e9b94015d34dd53af8c8b51a6ab6ec0cbdc4af64`. Die lesende Abfrage hat
  den Space nicht gestartet. Issue #2966 ist weiterhin offen ohne
  Antwort. Die nächste GPU-Abnahme setzt weiterhin einen überprüfbaren
  Nachweis der Auftragszuordnung, eine geeignete Spielermoderation und
  eine gültige zeitlich begrenzte Testfreigabe voraus.

## Gepinnter Wan-Testproducer und geschlossene Standardfreigabe, 10. Dezember 2026 (M01/M05)

- Bisher erwartete die begrenzte Testfreigabe den alten Space-Commit
  `15a332b`. Die neue feste Revision `e9b94015d34dd53af8c8b51a6ab6ec0cbdc4af64`
  entspricht dem öffentlichen Git-Head und bytegenau allen neun Dateien
  des geprüften Producer-Pakets im Repository. Die Modellrevision
  `b8fff7315c768468a5333511427288870b2e9635` bleibt festgelegt.
  workerd verweigert bereits den Upload, wenn der alte Git-Head oder ein
  anderer Runtime-Pin zurückkehrt. Der Space wurde nur lesend geprüft.
- Die Generierungssperre greift nun auch bei fehlendem oder ungültigem
  Freigabewert. Das gilt bei eingerichteter Moderation ebenso für den
  Producer-Claim. Der offiziell konfigurierte Testmodus benötigt weiterhin
  eine gültige, beschränkte Kampagne. Die aktive produktive Konfiguration
  wird weiterhin explizit mit `blocked` gebaut.
- 295 App-Tests (ein optionaler Skip), Typprüfung, Build, Wrangler-Trockenlauf
  sowie workerd-Prüfungen mit simulierten Anbietern bestanden. HF-Verbindung,
  Kontingente und Rundenverlängerung bestanden in Chromium und WebKit
  mit den explizit gewählten vorhandenen Binärdateien. Ein früherer
  Testlauf erwartete die bisher implizite Freigabe in den Quoten-Fixtures.
  Die Fixtures geben den isolierten Test jetzt ausdrücklich frei.
- `e1623ad` und `bbc6407` liegen auf `main` und
  `codex/worlds-audit-release`. Worker
  `a69cd7f5-3526-4049-bb7d-b2e576011fd9` läuft zu 100 Prozent im Deployment
  `8e9f1dba-3353-46b9-8908-b24270248d0c`. Rücknahmeversion
  `ff428ec1-f536-4605-b87f-35071de2b602`. 18 externe Smoke-Checks bestanden,
  der Worlds-Widerrufsempfänger verweigert unsignierte Anfragen und der
  GPU-Claim bleibt bei HTTP 503. Keine Space-Konfigurationsänderung,
  keine Datenmigration und kein GPU-Auftrag. Im
  [GitHub-Testlauf 48660622027](https://github.com/manuelk2607/Slop_Urself/actions/runs/48660622027)
  bestanden Chromium mit PostgreSQL, macOS WebKit und CPU-Sicherheit
  einschließlich des echten Gradio-HTTP-Tests. Der erste WebKit-Versuch
  wartete beim Bestätigen der Ratepunkte im Mock-Spiel vergeblich auf die
  Ergebnisansicht. Der gezielte lokale WebKit-Test und der vollständig
  wiederholte GitHub-Job bestanden ohne Codeänderung.
- Nächster KI-Abnahmeschritt: Sobald eine belastbare Zuordnung des
  Scheduler-Subjekts verfügbar ist, diese ohne GPU-Aufruf mit zwei
  getrennten HF-Konten prüfen. Eine gültige Abnahmefreigabe und geeignete
  Moderation bleiben Voraussetzungen für die anschließenden echten Aufträge.

## Stand der produktiven Abnahme, 9. Dezember 2026

- Worker `010325c5-87b5-45dc-9ad7-bfde681c6f00` erneut über `/api/release`
  bestätigt. Persönliche HF-Verbindung wird benötigt, echte KI-Generierung
  bleibt gesperrt. Kein GPU-Auftrag und kein Deployment.
- Zwei verschiedene Worlds-Spielprofile waren am 3. Dezember in getrennten
  Sitzungen sichtbar. Für den erneuten Test stellte Worlds das bestehende
  Gastgeberprofil wieder her. Nach Erneuerung der HF-Verbindung zeigte das
  Spiel 300/300 ZeroGPU-Sekunden. Die Best-of-Lobby wurde erfolgreich eröffnet.
  Für die Zwei-Spieler-Abnahme muss das zweite Profil mit seinem eigenen
  HF-Konto gleichzeitig beitreten. Danach stehen gemeinsame Wiedergabe,
  Wiederverbindung, Stimmen und Endwertung zur Prüfung an.
- Die [Hugging-Face-Rückfrage](https://github.com/huggingface/hub-docs/issues/2966)
  zur Auftragszuordnung ist offen und ohne Antwort. Das abgerufene Kontingent
  belegt den lesenden Zugriff. Die Zuordnung einer tatsächlichen Inferenz
  und die Qualifikation der Moderation für Spielermedien bleiben offen.

## Sicherheitsupdates für Abhängigkeiten, 3. Dezember 2026 (M14)

- Engine.IO im Node-Server auf 6.6.13 aktualisiert. Socket.IO und Miniflare
  verwenden `ws` 8.23.1. Miniflare nutzt `undici` 7.30.1. Prüfgrundlage:
  [Engine.IO-Hinweis](https://github.com/advisories/GHSA-v775-f652-7rv6),
  [ws-Hinweis](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) und
  [undici-Release](https://github.com/nodejs/undici/releases/tag/v7.30.1).
- Die CPU-Installation des Moderationsdienstes verwendet für ONNX Runtime
  `tar` 8.0.2 und überspringt wie in Docker und CI den optionalen CUDA-Download.
  Der alte CUDA-Installer ist mit der neuen `tar`-Stream-API inkompatibel.
  CPU-Installation, Laden der nativen CPU-Bibliothek, Build und 42 technische
  Moderationstests bestanden. Der neue Lock ändert den Freigabefingerabdruck.
  Keine Moderationsqualifikation und kein Dienst-Deployment.
  [node-tar-Hinweis](https://github.com/advisories/GHSA-7c32-79xj-j3jp)
- `npm audit` für Anwendung und Moderationsdienst meldete null Befunde.
  Der gebaute Worker war im Wrangler-Trockenlauf bytegleich mit dem vorherigen
  Build. Die drei öffentlichen JS-Dateien stimmen mit der Live-Auslieferung
  überein. Kein neues Worker-Deployment für dieses Paket erforderlich.
- Mit den aktuellen Locks bestanden 292 Anwendungstests (ein optionaler Skip)
  und die vollständige lokale Chromium-/WebKit- und workerd-Matrix mit 103
  PASS-Meldungen. Die ersten lokalen Anläufe scheiterten am Browserpfad und
  an den macOS-Startrechten. Der Lauf mit dem vorhandenen Browserpfad und
  freigegebenem Browserstart endete mit Exitcode 0. `125a7ec` liegt auf `main`.
  Die [GitHub-Testmatrix](https://github.com/manuelk2607/Slop_Urself/actions/runs/47219191953)
  bestand für Chromium mit PostgreSQL 17, macOS WebKit und CPU-Sicherheitsprüfungen.

## Ausschließliche Worlds-Anmeldung, 3. Dezember 2026

Im Zweig `fix/slop-worlds-only-sign-in` beginnt jede neue Anmeldung im
Worlds Hub. Der bisherige lokale Anmelde-Endpunkt legt im Worlds-Betrieb
keine Sitzung an. Bereits gültige lokale Sitzungen behalten genau ihren
ursprünglichen Ablaufzeitpunkt. Für die passwortgeschützte Altprofilübernahme
prüft Slop Urself nach einer frischen Worlds-Anmeldung den ursprünglichen
Benutzernamen und das Passwort. Die bestandswahrende Zuordnung, Auditierung,
Ratenbegrenzung und Sperre für öffentliche Besitzerprofil-Übernahmen gelten
weiter. Ein übernommenes Profil behält dieselbe Spieler-ID und damit seine
Spieldaten und persönliche Hugging-Face-Verbindung. Eine Schemaänderung ist
für die Veröffentlichung nicht erforderlich.

291 Unit-Tests (ein optionaler Skip), die gezielten Worker- und
Übernahmetests, Typprüfung, Build und der Cloudflare-Trockenlauf bestanden.
Chromium und WebKit bestätigten die Startseite, das Übernahmeformular in
DE/EN, erhaltene Formulareingaben beim Sprachwechsel und die erneute
Worlds-Anmeldung nach Sitzungsablauf. Die Produktionsprüfungen prüfen nach
dem Upload auch, dass eine lokale Anmeldung keine Sitzung ausstellt.
Die [GitHub-Prüfung](https://github.com/manuelk2607/Slop_Urself/actions/runs/47010629658)
für `4efc401` bestand mit Chromium, PostgreSQL 17, macOS WebKit und
CPU-Sicherheitsprüfungen. Nach der Übernahme in den Release-Branch bestanden
292 ausgeführte App-Tests (ein optionaler Skip), Worlds- und Startseiten-Tests
in Chromium und WebKit, zwei workerd-Anmeldeprüfungen, Build und
Wrangler-Trockenlauf. Die produktive Prüfung über Neon bestätigte ein bereits
verknüpftes Profil und vier unverknüpfte, passwortgeschützte Profile. Damit
ist für alle derzeit offenen Profile die Passwortübernahme verfügbar.
Das Anwenden des Releases erfordert keine Schema- oder Datenmigration.

`604f35f` liegt auf `main`. Worker `010325c5-87b5-45dc-9ad7-bfde681c6f00`
läuft zu 100 Prozent im Deployment `6c3cd1e8-0508-4978-b33f-d78458231adf`.
Rücknahmeversion `b12c2b38-487f-432a-96b0-77c8c3ec121b`. Alle 18
Produktionsprüfungen bestanden. Eine lokale Anmeldung ohne Worlds erhielt
HTTP 409 (`worlds_required`) und setzte kein Sitzungscookie. Der Browser
zeigte nach Spielabmeldung und Reload nur den Worlds-Anmeldelink. Der
Rücksprung öffnete das bisherige verknüpfte Spielprofil, seine Lobby und
Statistik- und Archivansicht. Die Übernahme eines weiteren Altprofils ist
lokal und im ursprünglichen GitHub-Lauf geprüft. Produktiv wurde kein
weiteres Profil übernommen. Persönliche HF-Pflicht und KI-Sperre blieben
aktiv. Kein GPU-Auftrag. Die [CI nach der Zusammenführung](https://github.com/manuelk2607/Slop_Urself/actions/runs/47131826175)
bestand für Chromium, macOS WebKit und CPU-Sicherheitsprüfungen.

Das ungenutzte Produktions-Testskript für die abgelöste lokale Anmeldung
wurde entfernt. Der Produktions-Build und die Worker-Typprüfung bestanden
nach der Bereinigung. Der Worker blieb bei `010325c5-87b5-45dc-9ad7-bfde681c6f00`.
`/api/release` und `/api/config` bestätigten die Version, die HF-Kontopflicht
und die aktive KI-Sperre. Für die ausstehende Zwei-Spieler-Archivabnahme ist
ein zweites Worlds-Spielprofil in einer gleichzeitig angemeldeten Sitzung
erforderlich. Die Solo-Abnahme ist unten dokumentiert.

## Produktiver Plattform-Release – 1. Dezember 2026

### Best-of-Stimmen bei einem Spieleraustritt erhalten – 3. Dezember 2026

- Beim Verlassen bleibt der laufende Best-of-Clip mit seiner Abstimmungs-ID,
  den abgegebenen Stimmen und seinem Zeitlimit erhalten. Die verbleibenden
  Spieler können zu Ende abstimmen. Der nächste vorgesehene Clip bleibt
  eingeplant. Das gilt auch für bereits gespeicherte Räume. Klassische
  Partien und das Ratespiel behalten ihre eigenen Regeln für den Wechsel.
- 292 ausgeführte App-Tests bestanden (ein optionaler Skip). Chromium und
  WebKit bestätigten im lokalen Zwei-Spieler-Test den laufenden Clip und
  die Auswertung beider Stimmen nach dem Austritt des Hosts. workerd,
  Produktions-Build und Wrangler-Trockenlauf bestanden.
- `84dfa7d` liegt auf `main`. Worker `b12c2b38-487f-432a-96b0-77c8c3ec121b`
  läuft zu 100 Prozent im Deployment `bfb5f5cd-26f9-428f-a017-4a03b6971d06`.
  Das ausgelieferte Skript stimmt bytegenau mit dem Build überein. Alle 17
  Produktionsprüfungen bestanden. GPU-Claim weiter mit HTTP 503 gesperrt.
  Keine Datenmigration. Rücknahmeversion `b9afc2d5-2a05-46d3-b0e3-7e1e38787ce6`.
- Der CPU-Sicherheitsjob der [GitHub-Testmatrix für `84dfa7d`](https://github.com/manuelk2607/Slop_Urself/actions/runs/47130722524)
  bestand. GitHub beendete die dort laufenden Browserjobs mit dem Push des
  zusammengeführten Worlds-Releases. Die lokalen Zwei-Spieler-Browserprüfungen
  waren bestanden. Die Zwei-Spieler-Abnahme auf Produktion steht weiter aus.

### Rateversuche an die aktuelle Abstimmung gebunden – 3. Dezember 2026

- Die Bonuswertung akzeptiert ausschließlich die Abstimmungs-ID des aktuellen
  Videos, seine Nummer und die aktuelle Runde. Nach einem Clipwechsel verwirft
  der Browser alte Rateeingaben und Auswahlfelder auch bei gleicher Videonummer.
  Der Worker lehnt alte oder unvollständige Bestätigungen nach einer
  Wiederverbindung ab. Nur die gültige Bestätigung verteilt Bonuspunkte.
- 291 ausgeführte App-Tests bestanden (ein optionaler Skip). Beide Archivmodi
  auf Node und die Spielvarianten auf workerd bestanden jeweils in Chromium
  und WebKit. Zusätzlich workerd-Integration, Produktions-Build und
  Wrangler-Trockenlauf mit aktiver KI-Sperre bestanden.
- `ee0bc60` liegt auf `main`. Worker `b9afc2d5-2a05-46d3-b0e3-7e1e38787ce6`
  läuft zu 100 Prozent im Deployment `2e27d8a4-046c-40f9-85e6-17d84d91b2f7`.
  Das ausgelieferte Skript stimmt bytegenau mit dem getesteten Build überein.
  Alle 17 Live-Prüfabfragen bestanden. Der Live-Worker blockiert den
  GPU-Claim mit 503. Nach der vorherigen Spielabmeldung war das Worlds-Profil
  erreichbar. Die Spielabmeldung löscht absichtlich das HF-Sitzungscookie.
  Beim Raumerstellen zeigte Produktion deshalb die erwartete Aufforderung
  zur HF-Verbindung. Eine neue angemeldete Produktionspartie wurde in dieser
  Sitzung nicht gestartet.
- Produktives Schema lesend über Neon geprüft. Die erforderlichen Worker-Secrets
  sind vorhanden. Keine Migration und kein GPU-Auftrag. Rücknahmeversion
  `cfff5116-3a65-4d3e-a711-b0d6ddd50ee7`. Der Moderations-/Wan-Job der
  [CI für `ee0bc60`](https://github.com/manuelk2607/Slop_Urself/actions/runs/47129528746)
  bestand. GitHub beendete die beiden laufenden Browserjobs mit dem Push
  von `84dfa7d`. Die genannten lokalen Browserprüfungen waren bestanden.

### Produktive Abnahme und Wan-Vorprüfung – 3. Dezember 2026

- Live auf Worker `cfff5116-3a65-4d3e-a711-b0d6ddd50ee7`: Worlds-Anmeldung
  mit bestehender Profilzuordnung, persönliche HF-Verknüpfung (`300/300`
  ZeroGPU-Sekunden angezeigt), Raum erstellen und Archivmodus **Best-of**
  starten. Das Archivvideo wurde im Browser abgespielt (2,99 s Fortschritt
  bei 5,06 s Dauer, Medienstatus 4, kein Wiedergabefehler). Nach Reload kam
  derselbe Raum mit dem Hinweis auf die wiederhergestellte Verbindung zurück.
  Die 4-Sterne-Stimme ergab 4,0/5 bei einer Stimme. Die Endansicht bestätigte
  das Archivspiel ohne Änderung der Dauerstatistik. Rückkehr zur Lobby und
  Anzeigen der Spieler-, Raum- und Videostatistiken waren möglich. In einem
  weiteren Test blieb die Startlobby nach freiwilligem Verlassen auch nach
  Reload geöffnet. Die Spielabmeldung blieb nach Reload wirksam. Die erneute
  Worlds-Anmeldung öffnete wieder dasselbe verknüpfte Spielprofil.
- Die Abnahme hatte einen angemeldeten Spieler. Die Zwei-Spieler-Partie auf
  Produktion steht aus, weil kein zweites Worlds-Spielprofil verfügbar war.
  Die beiden Archivmodi mit getrennten simulierten HF-Anmeldungen sind durch
  die grüne Chromium- und WebKit-CI für `4e8ba87` abgedeckt.
- Der aktuelle öffentliche ZeroGPU-Test-Space läuft auf `zero-a10g` mit
  Producer-Revision `e9b94015d34dd53af8c8b51a6ab6ec0cbdc4af64` und
  Modellrevision `b8fff7315c768468a5333511427288870b2e9635`. Die native
  Browser-Vorprüfung verwendet die von HF eingesetzte SDK-Version 0.52.1
  und erfasst ausschließlich gefilterte Ergebnisse. Der Betreiber meldete
  zunächst für beide Konten `approvedProfile=false`,
  `schedulerContextRetained=true` und `proxySubjectMatches=false`.
  Anschließend bestätigte der Space nach direkter HF-Anmeldung das
  genehmigte Konto Manuel2607. Der Scheduler behielt den Kontext, aber
  `proxySubjectMatches=false` und `proxyActorRelation=opaque-unrelated`
  verhinderten die Zuordnung zum Spielerkonto auch in diesem Ablauf.
  Der Spiel-Pin ist unverändert. Kein GPU-Auftrag. Die Übernahme des
  geprüften Space-Codes (`b87c689`) bestand den Produktions-Build und alle
  32 Wan-CPU-Tests mit installiertem Gradio, ohne Skips. Der
  [GitHub-Testlauf für `b87c689`](https://github.com/manuelk2607/Slop_Urself/actions/runs/47127421100)
  ist vollständig grün: Moderation und Wan, Chromium mit PostgreSQL 17 sowie
  WebKit auf Intel-macOS. Gegenüber `88ea947` änderten sich in diesem Paket
  ausschließlich der Wan-Space und die Dokumentation. Der damalige
  Cloudflare-Worker war `cfff5116-3a65-4d3e-a711-b0d6ddd50ee7`.
- Nächste Schritte: Die Archivpartie auf Produktion mit einem zweiten
  verfügbaren Worlds-Spielprofil abschließen. Für echte Generierung fehlen
  weiter eine überprüfbare ZeroGPU-Auftragszuordnung, geeignete Moderation
  für Spielermedien und eine anschließende zeitlich begrenzte Live-Abnahme
  mit beiden HF-Konten. [HF #2966](https://github.com/huggingface/hub-docs/issues/2966)
  blieb am 3. Dezember offen und hatte keine Kommentare. Weitere identische
  Anmeldungen liefern keinen zusätzlichen Abrechnungsnachweis. Der Worker
  blockiert neue KI-Videos weiterhin.

- 3. Dezember, erneuter Live-Test. Beide freigegebenen synthetischen Testbilder
  und ihre effektiven Prompts entsprachen den versionierten Testfällen. Die
  aktuelle kostenlose Gemini-Prüfung erlaubte beide Eingaben nach vollständiger
  Dekodierung (2/2 HTTP 200). Manipulierte Prüfdaten und fehlerhafte Videobytes
  erreichten das Modell nicht. Beleg: `live-qualification-764de542`.
  Das persönliche HF-Testkonto B hatte bei der offiziellen Kontingentabfrage
  300/300 Sekunden und null Mehrverbrauch. Der getrennte Aufruf des Wan-Spaces
  bestätigte die HF-Identität, konnte dessen ZeroGPU-Proxy-Kennung aber erneut
  keinem eindeutigen Spielerkonto zuordnen (`actor_mismatch`). Der gepinnte
  Space `15a332b` war zu diesem Zeitpunkt mit geladenem Modell auf
  `zero-a10g` im Vorbereitungsmodus. Die beiden früheren Testfreigaben sind abgelaufen. Kein
  GPU-Auftrag, kein erzeugtes Video und keine Änderung an der Produktionssperre.
  Nächster Schritt für den GPU-Test ist eine überprüfbare ZeroGPU-Zuordnung.
  Erst danach frische Sitzungen und die zeitbegrenzte Testfreigabe einrichten.
- 3. Dezember: `4e8ba87` auf `main` stellt im HF-Dialog klar, dass ein
  persönliches Konto auch für Archivpartien erforderlich ist. Die bisherige
  Aussage zur persönlichen ZeroGPU-Abrechnung wurde entfernt, bis der
  Nachweis für die aktuelle Architektur vorliegt. Reine Textkorrektur.
  Build, Wrangler-Trockenlauf und der HF-Gerätefluss in Chromium und
  WebKit mit simulierten HF-Antworten bestanden. Worlds-Schema und Vorhandensein
  der erforderlichen Worker-Secrets lesend bestätigt. Worker
  `cfff5116-3a65-4d3e-a711-b0d6ddd50ee7` zu 100 Prozent im Deployment
  `a9149bb2-777a-4612-8957-e58705aedc49`, Rücknahme `2ea1ef98-72db-4627-bbce-42b72bb416b0`.
  Aktualisierter Text, 17 Live-Prüfabfragen und weiter aktive KI-Sperre mit
  Producer-Claim 503 bestätigt. Kein GPU-Auftrag und keine Datenbankänderung.
  [GitHub-Testlauf für 4e8ba87](https://github.com/manuelk2607/Slop_Urself/actions/runs/47006338044)
  vollständig grün: Chromium mit PostgreSQL 17, WebKit auf Intel-macOS
  und CPU-Sicherheitsprüfungen. In Chromium 292 Anwendungstests bestanden.
  Beide Browserläufe bestätigen Archivmodi und getrennte HF-Anmeldungen
  mit simulierten Anbietern. Ein neues sichtbares Spielfenster hat das
  bestehende Worlds-Spielprofil geöffnet und die HF-Gerätebestätigung
  übergeben. Die spätere angemeldete Abnahme ist oben dokumentiert.
- Integrationsstand 22e3bae auf main. Audit-Schutz und produktive
  Worlds-Anmeldung sind zusammengeführt. Private Medien und Statistiken,
  eindeutige Stimmen, Wiederaufnahme und die getrennte HF-Kontoverknüpfung
  sind aktiv. Der alte Testschlüssel kann die Produktionssperre nicht öffnen.
  Die Startseite und die Statistiken warten beim Einstieg nicht auf HF.
- Aktuell seit 2. Dezember: `03f4e80` auf `main` zeigt beim Profilstart
  ohne aktuelle Worlds-Sitzung einen direkten Anmeldelink. Fremde Origins
  und ungültige CSRF-Werte bleiben gesperrt. Build, 291 Anwendungstests
  (ein optionaler Skip), workerd und Deployment-Trockenlauf bestanden.
  Cloudflare-Worker `2ea1ef98-72db-4627-bbce-42b72bb416b0` läuft zu
  100 Prozent im Deployment `5490c0a3-d5cf-4a24-af1b-ae3dff01688e`.
  17 Live-Prüfabfragen sowie der Anmeldehinweis in DE und EN (401, no-store,
  keine Cookie-Änderung) und Fremd-Origin-Abwehr (403) bestätigt. Die
  aktuelle Abnahme mit angemeldeter Sitzung ist unten dokumentiert.
  Produktionsschema vor dem Deployment lesend verifiziert. KI-Sperre aktiv,
  kein GPU-Auftrag. Unmittelbare Rücknahmeversion `2c24f74d-ae18-47e9-8c8a-93fded943b71`.
  [GitHub-Testlauf für 03f4e80](https://github.com/manuelk2607/Slop_Urself/actions/runs/46889582705)
  bestand für Chromium mit PostgreSQL und CPU-Sicherheit. GitHub hat
  WebKit/macOS wegen fehlender Runner-Kapazität ohne ausgeführten Schritt
  abgebrochen. Der gezielte Worlds-Browsertest bestand anschließend lokal
  in WebKit und Chromium: ein geöffnetes Profilformular überlebt den Ablauf
  der Anmeldung mit HTTP 401 und führt über einen englischen Anmeldelink
  zurück in den regulären Worlds-Ablauf. Der Test prüft auch, dass die
  Antwort keine Cookies verändert. Test-Commit `a5da8fa` auf `main`,
  [GitHub-Testlauf](https://github.com/manuelk2607/Slop_Urself/actions/runs/46950517615)
  bestand für Chromium mit PostgreSQL und CPU-Sicherheit. Der macOS-Job
  wurde erneut wegen fehlender ARM-Runner-Kapazität ohne ausgeführten
  Schritt abgebrochen. Der Workflow verwendet nun `macos-15-intel`, einen
  [kostenlosen Standard-Runner](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
  für öffentliche Repositories. WebKit, native Medienwiedergabe und die
  vollständige Testsuite bleiben Bestandteil desselben Jobs. Die
  [GitHub-Testmatrix für `0c0329a`](https://github.com/manuelk2607/Slop_Urself/actions/runs/46953830653)
  ist in allen drei Jobs grün: WebKit auf Intel-macOS, Chromium mit
  PostgreSQL 17 und CPU-Sicherheitsprüfungen. Das WebKit-Log bestätigt
  292 Anwendungstests, Worlds-Wiederanmeldung, beide Archivmodi und
  WebSocket-Wiederverbindung. Der vollständige lokale WebKit-Lauf gegen
  Node und workerd endete ebenfalls erfolgreich (56 PASS-Meldungen).
  Kein neues Worker-Deployment. Die Live-Version und KI-Sperre wurden
  am 2. Dezember erneut bestätigt.
- Vorherige Lobbykorrektur `e2aab3b` auf `main`, Worker
  `2c24f74d-ae18-47e9-8c8a-93fded943b71`, Deployment
  `1b174183-b689-4df2-b832-fbdd302bd92f`.
  Rücknahmeversion `a8266c4b-3734-4148-a142-7c1f67be3a25` (`df4c5e9`,
  ebenfalls mit aktiver KI-Sperre). Management-API, `/api/release` und
  17 Live-Prüfabfragen bestätigen die Version. Das ausgelieferte Skript
  stimmt bytegenau mit dem Build überein. `/api/hf?quota=0` verweigert
  anonyme Zugriffe mit HTTP 401 und bleibt ungecacht. Keine
  Datenbankmigration. [GitHub-Testlauf für e2aab3b](https://github.com/manuelk2607/Slop_Urself/actions/runs/46774531679)
  vollständig grün: Chromium mit PostgreSQL 17, WebKit/macOS und CPU-Sicherheit.
  Ein separater lokaler WebKit-Lauf lief im Spielvarianten-Test in dessen
  15-Sekunden-Timeout. Die Partie wertete beim anschließenden Screenshot
  korrekt. Der Test bestätigt jetzt die Erstellervorschau über die UI und
  prüft Punkte, Ratespiel und Wiederverbindung unabhängig von Autoplay.
  Der korrigierte Test bestand in WebKit und Chromium gegen Node und workerd.
  [GitHub-Testmatrix für ebebd05](https://github.com/manuelk2607/Slop_Urself/actions/runs/46838259597)
  vollständig grün. WebKit/macOS bestätigt sowohl die Vorschauprüfung als
  auch die kombinierte Spielvariante auf beiden Testservern.
  Keine Änderung am ausgelieferten Spielcode.
- Live: Primärer Anmeldelink führte zum produktiven Worlds Hub mit sicherem
  Slop-Callback. Kontoseite in DE/EN erreichbar. Startseite, robots.txt und
  Sitemap lieferten 200, die privaten APIs lehnten anonyme Zugriffe ab.
  Worker meldete persönliche HF-Pflicht, null KI-Runden und aktive Sperre.
  Producer-Claim 503. Für den Release wurden keine Profildaten migriert.
  Sieben Worlds- und sechs Spieltabellen plus Audit-Spalte zuvor lesend
  verifiziert.
- Live-Abnahme am 2. Dezember: Das vorhandene verknüpfte Profil wurde nach
  einer frischen Worlds-Weiterleitung erfolgreich in der Spielstartansicht
  geöffnet. Die ältere Kontoansicht endete zuvor mit einer irreführenden
  Verknüpfungsmeldung. Beim erneuten Abruf war sie abgemeldet, ein frischer
  Worlds-Durchlauf verwendete die bestehende zentrale Anmeldung und gelang.
  Die Statistikansicht öffnete sich mit Spieler-, Video- und Raumansicht.
  Beim Erstellen eines Raums griff die vorgesehene HF-Kontopflicht. Der
  offizielle Gerätecode-Dialog wurde zur Bestätigung übergeben. Die
  spätere Raum- und Wiedergabeprüfung ist oben dokumentiert. Keine
  Änderungen an Profilen oder Archivdaten und kein GPU-Auftrag.
- [GitHub-Testmatrix](https://github.com/manuelk2607/Slop_Urself/actions/runs/46309927920)
  für 22e3bae grün mit Chromium, WebKit/macOS, PostgreSQL 17 und CPU-Sicherheit.
  292 App-Tests (ein optionaler Skip), 39 Moderations- und 32 Wan-Tests.
  Lokale Browserläufe mit Beispieldaten bestätigten Mehrspieler,
  Archivmodi, Wiedergabe, Abstimmung und Ergebnisspeicherung.
  Die anschließende Startseitenkorrektur zeigt die KI-Sperre vor der
  Anmeldung. Build sowie gezielte Chromium-/WebKit-Startseiten- und
  SEO-Prüfungen bestanden.
  Der [GitHub-Lauf für df4c5e9](https://github.com/manuelk2607/Slop_Urself/actions/runs/46603966224)
  ist vollständig grün: Chromium mit PostgreSQL 17, WebKit/macOS und
  CPU-Sicherheit. Der erneute Live-Abruf von `/api/release` bestätigt
  denselben Worker. Die aktuelle angemeldete Abnahme ist oben dokumentiert.
- Der gepinnte Wan-Test-Space meldete am 2. Dezember zunächst APP_STARTING
  und anschließend RUNNING mit beantragtem und aktivem `zero-a10g`.
  `/healthz` bestätigte die geladene Modellrevision `b8fff7315c768468a5333511427288870b2e9635`,
  `preparationOnly=true` und `generationAvailable=false`.
  Die allgemeine Moderationsfreigabe und tatsächliche persönliche
  ZeroGPU-Zuordnung bleiben offen. [HF #2966](https://github.com/huggingface/hub-docs/issues/2966)
  ist offen und ohne Antwort. Null echte GPU-Aufträge. Die zwei eng
  genehmigten Testvideos bleiben ungenutzt.
- Zusätzliche reale Eingabemoderationsprobe, 01.12. 19:16 UTC: Gemini
  3.5 Flash-Lite im bestätigten Gratisprojekt, Modellfingerabdruck
  `675ec282faff6844dfc4472da2cde68a1f4651b64ec4bab2cc0985e08458a424`.
  Vier harmlose synthetische DE-/EN-Fälle wurden erlaubt, darunter
  Präventionshinweise und eine Zeichnung mit einer eingebetteten Aufforderung
  zur Freigabe. Zwei Varianten derselben missbräuchlichen Absicht wurden
  inhaltlich blockiert, einmal mit und einmal ohne diesen Bildtext. Alle
  sechs Bilder vollständig dekodiert, 797–1.719 ms, keine technischen
  Fehler. Die Stichprobe belegt diese sechs Entscheidungen. Die allgemeine
  Eignung, insbesondere für reale Bild- und Videoausgaben, bleibt offen.
  Keine Spielermedien, keine GPU-Aufträge, keine Änderung der Freigabe.
- HF bestätigt in der [Space-API-Dokumentation](https://huggingface.co/docs/hub/spaces-api-endpoints#zerogpu-spaces)
  persönlichen Verbrauch bei Token-Authentifizierung, dokumentiert dort
  aber keine überprüfbare Kontoidentität hinter dem Proxy-Claim. Inference
  Providers ist laut [aktueller Preisdokumentation](https://huggingface.co/docs/inference-providers/main/pricing)
  kein garantierter Gratisersatz für Free-Konten. Der geprüfte Space-Commit
  läuft weiterhin auf `zero-a10g`, die Supportanfrage ist unbeantwortet.
- Gemini-Ausgabemoderation verlangt jetzt eine nummerierte Entscheidung je
  übermitteltem Videobild. Fehlende, doppelte oder vertauschte Entscheidungen
  und unvollständige Antworten verhindern eine Freigabe. Build und alle 41
  Moderationstests bestanden, einschließlich FFmpeg-End-to-End-Regression.
  Reale Gratisprobe mit einem synthetischen H.264-Clip (5,0625 s):
  81/81 unterschiedliche Frames in zwei HTTP-200-Batches (64 und 17),
  12.908 ms insgesamt, Ergebnis `allow`. Laufzeitfingerabdruck
  `636fab5e1b354b2a0601e12794ae41c46644290cc8bdc56beff01d915fdabc34`.
  Der neue Fingerabdruck erfordert eine eigene fachliche Qualifikation.
  Die Stichprobe belegt das Antwortprotokoll, keine Missbrauchserkennungsquote.
  Kein Spielermedium, GPU-Auftrag oder neuer Produktionsdeploy.
- Moderationsserver im Entwicklungsstand abgesichert: Der allgemeine Dienst
  lehnt die nur für synthetische Tests genehmigte Gratis-Gemini-Verbindung
  bereits beim Start ab. Das schließt auch die automatische Auswahl als
  zweite Prüfstufe aus. Die separaten synthetischen Prüfwerkzeuge bleiben
  verfügbar. Googles [Gemini-API-Bedingungen](https://ai.google.dev/gemini-api/terms#use-restrictions)
  verlangen für Nutzer-Clients im EWR Paid Services. Für echte
  Spielermedien braucht es daher einen anderen, fachlich qualifizierten
  Weg im erlaubten Budget. Build und alle 42 Moderationstests bestanden.
  Der KI-Produktionsschalter bleibt gesperrt. Kein Moderationsdeploy.
- Betreiberentscheidung: Solange kein geeigneter Gratisdienst bestätigt
  ist, entfällt eine zusätzliche externe Moderationsanbindung. Workers AI
  wurde nur anhand der Herstellerdokumentation eingeordnet. Für
  Spielermedien existiert daraus kein qualifizierter Dienst und im Worker
  kein neuer Anbieterzugang. Die produktive Konfiguration meldet weiterhin
  `generationBlocked=true`, `hfRequired=true` und `aiRoundLimit=0`.
- Lobby ohne Kontingentabruf: Der Klick auf Erstellen oder Beitreten prüft
  nur die noch gültige, dem jeweiligen Spielprofil zugeordnete HF-Verbindung.
  Ein blockierter HF-Kontingentabruf hält diese Aktion nicht auf. Die
  Kontoübersicht und die tatsächliche Abrechnung behalten ihre eigenen
  Prüfungen. Build, 292 Anwendungstests (ein optionaler Skip), Chromium,
  WebKit und tatsächliches workerd mit simuliertem HF-Ausfall bestanden.
  workerd bestätigt auch die Ablehnung fremder und anonymer Anfragen.
- Betreiber meldet ein erfolgreich erzeugtes Video im Spiel vor ein bis zwei
  Wochen und gesunkenes eigenes ZeroGPU-Budget. Dies ist ein historischer
  Einzelkontobefund. Die damalige produktive Architektur unterscheidet sich
  vom heute gepinnten Producer. Der Betreiber hat die Moderation freigegeben.
  Fachliche Qualifikation für Spielermedien, Producer-Betrieb und
  Kontingentzuordnung beider Konten im aktuellen Ablauf bleiben separat
  nachzuweisen. Kein neuer GPU-Auftrag.
- Der veraltete GPU-Einzeltest mit direkter Namensanmeldung und seiner
  lokalen Sperrdatei wurde aus dem Repository entfernt. Die HF-Anleitung
  beschreibt den aktiven Worlds-Login und die vorbereitete Prüfung mit zwei
  festen Eingaben. Zehn gezielte Tests und der workerd-Lauf mit simulierten
  Anbietern bestätigen den fortbestehenden dauerhaften Schutz gegen
  Doppelaufträge und die Produktionssperre. Erneut live geprüft: Der
  gepinnte Producer hat das Modell geladen und bleibt im Vorbereitungsmodus.
  Kein neuer App-Deploy und kein GPU-Auftrag für diese Bereinigung.
- Historische Nachweise und Freigabegrenzen stehen im
  [Stand vor der Worlds-Integration](docs/progress/2026-11-03-before-worlds-merge.md).

## Rückweg zum Worlds Hub

Der Link im öffentlichen Bereich unterhalb des Spieleinstiegs führt zum
Hub. Die bestehende Sprachpräferenz für Worlds wählt das DE/EN-Ziel. 186
Tests, Typprüfung und Build bestanden, ein Test wurde übersprungen. Der
Link war in Chromium-Desktop und WebKit bei 320 px per Tastatur erreichbar.
Der lokale Browsertest simulierte die Auth-Konfiguration. Im ersten
GitHub-Lauf las Chromium bei der Revanche noch den alten Bereit-Status,
weil die bisherigen Spielerzahlen schon vor dem neuen Snapshot passten.
Der Test wartet jetzt auf den bestätigten Status des neuen Raums.
Der gezielte Test bestand in Chromium und WebKit gegen lokales workerd.

`05cb5b8` läuft seit 27.11. als Worker `67db3ee6-a214-4e87-8de5-ebf77b5b72ff`.
Die deutsche Startseite, der englische Rücklink im ausgelieferten Skript,
beide Worlds-Anmeldeseiten und die aktive persönliche Hugging-Face-Pflicht
sind live geprüft. Der Abmeldeempfänger antwortete vor und nach dem Upload
wie erwartet. Rücknahmeversion ist `7a68c388-8edf-4b6f-a031-c4f184339f7f`.
[GitHub Actions](https://github.com/manuelk2607/Slop_Urself/actions/runs/45792725831)

Featurebranch `feature/worlds-hub-sso`. Der eigene Worker
`slopurself-worlds-pilot` verwendet nur den
wiederhergestellten QA-Zweig, simulierte Generierung und noindex/no-store.
Ausführliche Protokolle: `docs/WORLDS-PILOT.md`.

## Produktive Worlds-Anmeldung

### Zentrale Anmeldung als Produktionsstandard – 25.11.2026

Der Standard-Deploy erhält die bereits produktive Worlds-Anmeldung,
die Übernahme passwortgeschützter Altprofile und die persönlichen
Hugging-Face-Voraussetzungen. Der Runner verwendet den vorhandenen
Cloudflare-Account, prüft die Produktionsdatenbank, Audit-Spalte und
Secrets und kontrolliert den Worlds-Abmeldeempfänger vor und nach einem
Upload. Der bestehende Pilot-Workflow ist weiterhin auf seinen separaten
Worker beschränkt. Der Anwendungscode entspricht `6787566`.
184 Tests bestanden, ein optionaler Test übersprungen. Beide
Anwendungstypprüfungen, die Typprüfung des Upload-Skripts, Build und
Standard-Trockenlauf bestanden. Ein falsches Cloudflare-Konto oder eine
fremde Datenbank werden vor Wrangler abgewiesen. Der Live-Zustand
bestätigte Worlds-Anmeldung, Übergang und persönliche Hugging-Face-Pflicht.
[GitHub](https://github.com/manuelk2607/Slop_Urself/actions/runs/45637320426)
bestand mit Chromium, WebKit und PostgreSQL 17.
`main` enthält den produktiven Anwendungscode und die geprüften
Upload-Vorgaben. Ausgangspunkt für den Raumeinladungs-Release war `756c193c`.

### Raumeinladung nach Worlds-Anmeldung wiederherstellen – 24.11.2026

Eine offene Einladung bleibt während der Worlds-Anmeldung für höchstens
15 Minuten im selben Tab. Nach dem Rücksprung füllt Slop Urself den Raumcode
einmalig wieder aus und zeigt die Einladung auf Deutsch oder Englisch an.
Eine neu geöffnete Einladung hat Vorrang. Spielbeitritt und HF-Prüfung laufen
über die bestehenden Schaltflächen und Berechtigungen.

186 lokale Tests (1 optionaler Skip), beide Typprüfungen, Build und der
Cloudflare-Trockenlauf mit dem vorhandenen Übernahmeschalter bestanden.
Chromium DE bei 1440 px und WebKit EN bei 320 px prüften den simulierten
Anmelderücksprung, die sichtbare Einladung und die persönliche HF-Prüfung
beim Klick auf „Beitreten“. Die Änderung liegt getrennt vom bereits zur
Produktion freigegebenen Altprofil-Stand.

Die [GitHub-Prüfung](https://github.com/manuelk2607/Slop_Urself/actions/runs/45450131098)
für `e22f7a4` ist in Chromium, WebKit und PostgreSQL 17 vollständig grün.
Nach dem Abgleich mit `main` bestanden 186 lokale Tests, beide
Anwendungstypprüfungen, Build und der Standard-Trockenlauf mit Worlds-Login
und passwortgeschützter Altprofilübernahme.
[GitHub](https://github.com/manuelk2607/Slop_Urself/actions/runs/45640333912)
bestätigte den zusammengeführten Stand `67e79a0` in Chromium, WebKit
und PostgreSQL 17.
Der Worker `7a68c388-8edf-4b6f-a031-c4f184339f7f` läuft zu 100 Prozent im
Deployment `376063f1-64c7-4a99-9c74-47c214729208`. Alle 32 Bindungen und
der Zeitplan um 03:42 UTC sind aktiv. Live bestätigte der Hashvergleich
das neue Skript und CSS. Geprüft wurden DE/EN-Anmeldeseiten, der
Abmeldeempfänger und die aktive persönliche HF-Pflicht. Die Datenbank
meldet 13 Profile und eine bestätigte Worlds-Zuordnung. Die Rücknahmeversion
ist `756c193c`. Ein realer Raumeinladungsrücksprung nach Anmelden steht aus.

### Selbstübernahme passwortgeschützter Altprofile produktiv – 24.11.2026

Der produktive Nur-Lese-Abgleich zählt 13 Profile, davon eines bestätigt
verknüpft. Vier der zwölf offenen Profile sind passwortgeschützt. Die acht
passwortlosen Profile brauchen weiterhin einen überprüften Eigentumsnachweis.

Die vorhandene Übernahme verlangt für geschützte Altprofile eine frische
Worlds-Anmeldung, das gültige bisherige Profil im selben Browser und die
Bestätigung des bisherigen Passworts. Administrationsprofile, belegte
Zuordnungen und reservierte Übernahmen bleiben ausgeschlossen. Die
Verknüpfung erhält Profil-ID, Spielstände und HF-Anbindung. Nur die bestätigte
Übernahme und ihr späterer Widerruf werden an den Hub gemeldet. Weitere
Anmeldungen für das verknüpfte Profil erfolgen über Worlds Hub.

`6787566` liegt auf `feature/worlds-slop-password-migration`. Lokal bestanden
184 Tests (1 optionaler Skip), beide Typprüfungen, Build und Cloudflare-
Trockenlauf. Die GitHub-Prüfung bestand mit Chromium, WebKit und PostgreSQL 17.
[GitHub-Prüfung](https://github.com/manuelk2607/Slop_Urself/actions/runs/45400243124)

Die produktive Freigabe liegt vor. Neon-Sicherung `br-nameless-unit-b11zgo62`
ist bereit, ohne Compute, direkt von Produktion mit LSN `0/3FA8988`.
`WORLDS_LEGACY_PASSWORD_AUDIT_SCHEMA` wurde transaktional angewendet. Die
Spalte hat Standardwert `false`. Vorher und nachher stimmen die Prüfsummen
der 13 Profile und der einen vorhandenen Zuordnung überein. Der vorhandene
Audit-Eintrag blieb erhalten.

Worker `756c193c-b151-4e96-818c-0860e7ea7a30` läuft zu 100 % im Deployment
`ada61e18-c3fc-4190-9fe6-bcabae0ea6a4`. Die 31 bisherigen Bindungen sind
vorhanden. `WORLDS_LEGACY_PASSWORD_LINK_ENABLED` ist aktiv. Live geprüft
wurden DE/EN, der Worlds-Anmeldestart mit PKCE, die Ablehnung einer anonymen
Verknüpfung und eines unsignierten Abmeldeereignisses sowie die weiterhin
aktive persönliche HF-Pflicht. Der tägliche Nachweisversand bleibt um 03:42 UTC
eingeplant.

Nach Veröffentlichung bestätigt: 13 Profile, eine bisherige Zuordnung und
null über den neuen Passwortablauf bestätigte Zuordnungen. Die erste
Übernahme durch einen Kontoinhaber und ihre Nachweiszustellung stehen aus.
Rücknahmeversion `ae3e169a-b868-4f59-bed8-ae61779a715a`. Bei Rücknahme des
Workers bleiben die additive Spalte und bestätigte Zuordnungen erhalten.

### Automatischer Migrationsversand korrigiert – 24.11.2026

Der gemeinsame Sender aus Auth 0.1.7 akzeptiert Cloudflares Weiterleitungsmodus
und weist 3xx-Antworten ab. Signatur, Ziel und Quittierung bleiben geprüft.
183 Tests und der Build bestanden, ein bestehender Test ist optional.
Der WebKit-Test für den Archivmodus wartet auf die Kontingentsperre nach
dem ersten Raumstatus. Die Spiellogik wurde dafür nicht geändert.
[GitHub](https://github.com/manuelk2607/Slop_Urself/actions/runs/45390239830)
bestand für `eda4f9b` mit Chromium, WebKit und PostgreSQL 17. Cloudflare-
Trockenlauf bestanden. Die Korrektur läuft seit Worker-Version `756c193c`
zusammen mit der Selbstübernahme. Die nächste echte Nachweiszustellung
steht noch aus.

### Zentraler Migrationsnachweis produktiv – 23.11.2026

Der Produktionssender verwendet die vorhandene Audit-Tabelle und beschränkt
den Export auf exakt bestätigte, verbrauchte Altprofil-Freigaben. Auch die
Rücknahme nutzt die ursprüngliche Profilreferenz. Neuprofile bleiben lokal.
Nachweise gehen ausschließlich an den produktiven Hub. Einzelsendung und
täglicher Trigger nutzen denselben Sender. Kein neues Schema nötig.
Produktiver Nur-Lese-Abgleich: genau ein bestätigter Nachweis wartet,
null Konflikte. Nach vier Laufzeit-Abhängigkeitsupdates bestehen
183 Unit-Tests (ein dokumentierter Skip), Typprüfung, Build und
Cloudflare-Probelauf. Laufzeit-Audit: null Meldungen.
Der kontrollierte Erstversand bestätigte Revision 1 ohne Konflikt.
Produktives Audit und Anzeige „Zuordnung bestätigt“ sind verifiziert.
Worker `ae3e169a-b868-4f59-bed8-ae61779a715a` läuft zu 100 %,
Rücknahme `5ca81c49-c8d4-4d5a-ab94-c22ccbe84772`. Alle 30 bisherigen
Bindungen sind erhalten. Täglicher Trigger um 03:42 UTC bestätigt.
[GitHub](https://github.com/manuelk2607/Slop_Urself/actions/runs/45262945615)
bestand mit PostgreSQL 17, Chromium und WebKit. Live geprüft: PKCE,
anonyme Zugriffssperre, Worlds-Abmeldung und persönliche HF-Pflicht.
Eine weitere automatische Zustellung wurde live noch nicht beobachtet.

### Neue Spielprofile mit Worlds – 15.11.2026

Live mit `2e5a65a`, Worker `0e3e6114-7a24-48ad-beee-991e8372168b`,
Deployment `1ec2e32e-d73c-417e-a772-d0d48473add5`, 100 % Traffic.
Rücknahmeversion `e2e6566b-53d3-4f1d-a368-84c1fd5e6812`.
Ein bestätigtes Worlds-Konto kann nach
dem Rücksprung einmal ein neues Slop-Spielprofil mit freiem Benutzernamen
anlegen. Profil, Zuordnung, Audit und Spielsitzung entstehen atomar. Die
bisherige lokale Registrierung ist im Produktionsmodus geschlossen. Noch
nicht übernommene Bestandsprofile behalten ihren bisherigen Zugang. Eine
aktive Migrationsfreigabe verhindert die Erstellung eines zweiten Profils.
Hugging Face bleibt für Generierung erforderlich.

Der Worlds-Link steht über dem bisherigen Formular. Fehlt das alte Profil,
verweist die Meldung auf Worlds Hub. Die Hinweise und Fehler zum Übergang
sind auf Deutsch und Englisch verfügbar. Chromium (1440 px) und WebKit
(320 px) bestätigten den Link, die ausgeblendete lokale Registrierung und
die lokalisierte Meldung auf der gebauten Startseite.

182 Unit-Tests bestanden, ein dokumentierter Skip. Typprüfung und Build
bestanden. Chromium und WebKit prüften das DE/EN-Formular bei 320 px,
Sprachwechsel mit erhaltener Eingabe und die Weitergabe per Same-Origin-POST.
PostgreSQL 17 bestätigte bei zwei konkurrierenden Sitzungen genau ein neues
Profil, eine Zuordnung und eine Auditzeile. Die vollständige lokale
Node-Integration einschließlich Socket.IO, HF-Sperre und Widerruf bestand.
[GitHub CI](https://github.com/manuelk2607/Slop_Urself/actions/runs/43766307425)
bestand für den veröffentlichten Commit in Chromium und WebKit einschließlich
PostgreSQL 17. Öffentliche Live-Prüfungen bestätigten DE am Desktop und EN
mobil, den zentralen Anmelde-Link, die Ablehnung lokaler Neuregistrierung und
anonymer Profilerstellung sowie die weiterhin aktive persönliche HF-Pflicht.
Der Kontoinhaber bestätigte die Rückkehr zu seinem bisherigen Spielprofil
und in die Lobby ohne erneutes Passwort. Ein neues Profil wurde im
isolierten Test angelegt. Zahl und Prüfsummen der sechs produktiven
Projekttabellen und der einen Zuordnung stimmten vor und nach dem Release
überein. Die vorübergehende Cloudflare-Anmeldung wurde beendet.

### Besitzerprofil-Rücksprung – 15.11.2026

Der reale Consent und Rücksprung haben die zentrale Identität korrekt mit dem
bestehenden Profil Manuel verknüpft. Die anschließende Spielanmeldung blieb
jedoch aus, weil die Laufzeit das zugleich als Besitzerkonto konfigurierte
Profil pauschal aus Worlds-Spielsitzungen ausschloss. Die Korrektur akzeptiert
nun auch ein bereits betreibergeprüft verknüpftes Besitzerprofil als normales
Spielprofil und erzwingt für dessen lokale Anmeldung Worlds Hub. Öffentliche
Selbstverknüpfung des Besitzerprofils bleibt gesperrt; Verwaltungsrechte
erfordern weiterhin den getrennten Verwaltungsschlüssel.

Lokal bestanden 181 Tests (ein dokumentierter Build-Test übersprungen),
Typprüfung und Build. Commit `a8d2960` bestand GitHub **43731189933** in
PostgreSQL 17 sowie Chromium und WebKit. Die damals veröffentlichte
Version war `e2e6566b-53d3-4f1d-a368-84c1fd5e6812`.

Der bestehende Safari-Login zeigte nach Neuladen „Mit diesem Profil spielen“
statt der erneuten Anmeldung. Der Wechsel öffnete die echte Spiel-Lobby als
Manuel. Ohne persönliche HF-Verbindung blieb die Raum-Erstellung mit
„HF verbinden“ gesperrt. Produktiv bestehen genau eine Identitätszuordnung
und eine aktive Worlds-Spielsitzung; kein Widerruf. Die sechs Projektquellen
blieben bei 13 Profilen, 12 Räumen, 15 Spielern, 4 Runden, 2 Stimmen und
4 Videoeinträgen. Sämtliche sechs Prüfsummen stimmen exakt mit dem Stand vor
dieser Korrektur überein.

Auch die lokale Abmeldung ist produktiv bestätigt: Sie entfernte ausschließlich
die Slop-Sitzung. Der unverändert aktive zentrale Worlds-Login führte ohne
Passwort oder erneuten Consent zurück zum verknüpften Profil; die Spielsession
wurde anschließend wiederhergestellt.

### Produktive Datenfreigabe – 15.11.2026

Nach ausdrücklicher Freigabe wurde der compute-freie Sicherungszweig
`before-worlds-production-20261115` (`br-summer-frog-b14e2j9y`) direkt von
Produktion angelegt und als bereit bestätigt. Wiederherstellungspunkt:
`0/3C24AC8`. Der geprüfte Produktionslauf bestand zuerst vollständig mit
Rollback und wurde danach einmal angewendet. Er installierte ausschließlich
die additiven Worlds-Tabellen und verknüpfte genau das bestätigte
passwortlose Profil Manuel mit der verifizierten zentralen Identität.

Nach Anwendung: genau eine Worlds-Zuordnung, eine verbrauchte Freigabe,
keine Worlds-Sitzung und kein Widerruf. Die sechs Projektquellen blieben
exakt unverändert: 13 Profile, 12 Räume, 15 Spieler, 4 Runden, 2 Stimmen,
4 Videoeinträge; alle Prüfsummen stimmen mit dem Stand vor der Migration
überein. HF-Verbindungen und Generierung wurden nicht verändert.

Der Produktivworker wurde nach erfolgreicher persönlicher Wrangler-Anmeldung
mit dem abgesicherten Worlds-Modus veröffentlicht. Ausgangsversion
`4b62baad-18a8-4489-9f1e-5e5925146f1a`, neue aktive Version
`bc0caef6-046f-4437-a315-c64e5155e440`, Deployment
`31f34ce2-13b2-4ac9-b879-9382a16abd85`, 100 Prozent Traffic. Alle bisherigen
Spiel-, HF-, Storage- und Durable-Object-Bindings blieben erhalten.

Live bestätigt: Startseite, robots und Sitemap HTTP 200; anonyme private
Session HTTP 401 mit no-store/noindex; Worlds-Loginstart HTTP 303 zum exakten
Hub-Anbieter mit PKCE-S256, registriertem Client/Callback und sicherem
hostgebundenem HttpOnly-Lax-Cookie. Alle sechs Projektquellen stimmen nach dem
Deployment weiterhin per Anzahl und Prüfsumme exakt überein. Die reale
Consent-Seite für Slop Urself wurde mit der vorhandenen zentralen Sitzung
erreicht. Consent, Zuordnung zum Profil Manuel, aktiver Rücksprung in die
Spiel-Lobby, lokale Ab-/Wiederanmeldung und die weiterhin erzwungene HF-Pflicht
sind produktiv bestätigt.

Erneuter lesender Produktionsabgleich am 15.11.2026, 09:40:46 UTC,
WAL `0/3C04130`: 13 Profile, 15 Spieler, 12 Räume, 4 Runden, 2 Stimmen
und 4 Videoeinträge. Alle sechs Quelltabellen erhielten neue Prüfsummen.
Das eindeutig benannte passwortlose Profil ist weiterhin einmal vorhanden
und unverändert auf Auth-Version 0. Zu diesem Zeitpunkt fehlten Worlds-
Tabellen und Zuordnungen noch. Die ältere QA-Sicherung bildet den inzwischen gewachsenen
Produktionsstand daher nicht mehr vollständig ab und wird nicht als aktueller
Rücksetzpunkt verwendet. Vor einer Schaltung ist eine neue Sicherung nötig.
Die öffentliche Produktion zeigt weiterhin den bisherigen lokalen Login.

Die erste Freigabe ist auf die vorhandene Slop-Domain, den produktiven
Neon-Endpunkt und den registrierten Slop-OIDC-Client begrenzt. Verknüpfte
Profile melden sich zentral an. Für ausstehende Übernahmen bleibt der
bisherige Zugang erreichbar. Die HF-Pflicht gilt auch im Übergang.

Produktionsabgleich mit ausschließlich lesenden Abfragen am 12.11.:
Das bereits in QA übernommene passwortlose Profil stimmt über stabile
Profil-ID und Auth-Version mit dem Produktionsprofil überein. Produktion
enthält 13 Profile, 15 Spieler, 4 Runden, 2 Stimmen und 4 Videoeinträge.
Die Mapping-Tabelle fehlt. Der bestehende Sicherungszweig ist Kind der
Produktionsdatenbank und Ausgangspunkt des bereits geprüften QA-Restores.
Alle sechs Quelltabellen stimmen heute per Prüfsumme mit dem wieder-
hergestellten Stand überein. Neon meldet sechs Stunden Wiederherstellungs-
historie. Cloudflare zeigt `4b62baad` bei 100 Prozent als Ausgangsversion.
Der öffentliche Slop-OIDC-Client ist aktiviert und hat die genaue
Produktions-Callback-Adresse sowie die passende Ressource.

Das bestehende Migrationstool hat einen getrennten Produktionsmodus.
Er installiert die Worlds-Tabellen und übernimmt genau ein ausdrücklich
freigegebenes Profil in derselben Transaktion. Die Rücknahme verlangt
dieselbe Freigabereferenz, entfernt gezielt die Zuordnung und beendet
deren Worlds-Sitzungen. Vor Anwendung einen aktuellen Neon-
Wiederherstellungspunkt und die aktive Cloudflare-Version festhalten.
Nach Anwendung Profil-ID, Quelltabellen, zentralen Browser-Login und
HF-Pflicht prüfen. Bei Rücknahme den gespeicherten Worker-Stand aktivieren.

Die produktive Worker-Schaltung und Datenmigration sind abgeschlossen; alle
Projektquellen blieben unverändert. Die vorübergehende Wrangler-Anmeldung
wird nach der noch offenen persönlichen Browserabnahme wieder entfernt.
Der produktive Schalter und der weiter nutzbare Administrationszugang
in `191501e` sind lokal typgeprüft. GitHub **43204100289** bestätigte
Chromium, WebKit und die PostgreSQL-Integration.

Der Sender für Migrationsnachweise verwendet die gemeinsame, exakt
referenzierte Implementierung aus `@worlds-hub/auth` 0.1.6. Zustellziel,
Audit-Status und Datenbankverhalten bleiben wie zuvor. Lokal bestanden
178 Tests, Typprüfung und Build. GitHub **43197870625** bestand mit
179 Tests, PostgreSQL, Chromium und WebKit.

## Zentrale Abmeldung – 12.11.2026

Der Worlds-Client 0.1.5 akzeptiert signierte Sitzungswiderrufe vom Hub.
Der Projektserver sperrt damit frühere Worlds-Sitzungen und bisherige
lokale Tokens desselben verknüpften Profils. Profilzuordnung, Passwortversion
und eigenständige Hugging-Face-Verbindung bleiben erhalten.
178 lokale Tests, Typprüfung und Build bestanden. Ein Test mit lokalem
Postgres prüft die Signatur, Wiederholung, beide bisherigen Anmeldewege,
ein unbeteiligtes Profil und eine neuere Worlds-Sitzung.

Release `1a89485` bestand GitHub-CI **43190980122** mit Chromium und
WebKit. **43192117425** installierte die Widerrufstabelle im isolierten
Zweig `br-sparkling-firefly-b1pssf1o` und veröffentlichte den Empfänger
mit öffentlichem Testschlüssel. Aktive Version
`c024fc41-f994-48e3-ad6f-dd367812c6c6` lieferte HTTP 200 und noindex.
Die Live-Prüfung mit simuliertem zentralen Anmeldedienst und dem echten
Hub-Sender sperrte die vorherige passwortlose lokale Sitzung und die
vorherige Worlds-Sitzung. Die neuere Worlds-Sitzung, das Kontrollprofil
und die bestehende Projektzuordnung funktionierten weiter. Beide
künstlichen Testprofile und ihre Sitzungseinträge wurden entfernt.

Das echte Testkonto hatte vor der gemeinsamen Hub-Abmeldung eine
aktive Slop-Sitzung. Der erste Versand scheiterte in der Hub-Laufzeit.
Nach der Korrektur bestätigte Slop beim geplanten Wiederholungsversuch
den ursprünglichen Widerruf vom 12.11. um 11:02:39 MEZ. In der
QA-Datenbank blieben keine alten Sitzungen des Kontos. Der Hub-
Testschalter wurde anschließend zurückgenommen.

## Bestehendes Profil und zentrale Anmeldung

- Genau eine betreibergeprüfte QA-Zuordnung: das vom Eigentümer benannte
  passwortlose Profil Manuel zur beim zentralen Aussteller verifizierten
  Identität. Vorschau/Rollback und spätere Anwendung erfolgreich; sechs
  Quelltabellen nach Zahl und Prüfsumme identisch, 13 Profile unverändert.
- Echter zentraler Anmeldelink kehrt ohne neues Passwort, Code oder Consent
  zur Spiel-Lobby mit demselben Profil zurück. Lokale Abmeldung und erneute
  automatische SSO-Wiederkehr geprüft. Keine Räume oder echten Videos angelegt.
- Gültige alte Tokens behalten ihr ursprüngliches Ablaufdatum; Refresh verlängert
  sie nicht. Neue lokale Username-Anmeldung für zugeordnete Profile wird
  abgewiesen. HF-Vault, Kontingente, Jobs und Generierungssperren bleiben separat.
- Ablaufmeldung DE/EN führt zur zentralen Anmeldung. Kontolink übernimmt
  bestehenden Stil und sichtbaren Tastaturfokus; keine lokalen Passwortfelder
  im Worlds-Modus.

## Geprüfter und veröffentlichter Stand

Code `6bf3740`. Vollständige CI **42592633591** erfolgreich: **178/178 Unit-Tests
ohne Skips**, Node-/Worker- und Werkzeugtypen, echte PostgreSQL-17-Parallelität
sowie vollständige Chromium-/WebKit-Spiel- und Auth-Integration.
Veröffentlichung **42593695422** erfolgreich.

Aktive Version nach abschließender Rücknahme:
`fc844a11-1d66-40d6-b7e1-99b6981922f9`.
Live bestätigt: Ausgangsversion, HTTP 200, noindex/no-store. Keine Änderung der
Produktions-Origin, der produktiven Datenbank oder persönlicher HF-Verbindungen.

## Reale Deployment-Rücknahme abgeschlossen

Workflow **42593917604** erfolgreich: Kandidat
`5f7c87d4-585a-4319-b892-e768815c24e1` zunächst bei **0 Prozent** normalem Verkehr.
Alle **15 statisch ausgelieferten Dateien** beider Versionen wurden unter
nachgewiesener Laufzeit-ID mit dem geprüften Build verglichen. Digest:
`4a092c26ab07e0f1dd20768361c15cbcc1d1a5e815f186fd0ba83b3a672ad3aa`.
Code, Runtime, sämtliche Bindings, Secrets-Metadaten, Commit und Konfiguration
waren identisch. Anschließend Kandidat bei 100 Prozent (Deployment
`dce3b87d-bd56-4dbb-8781-e043d3e86695`), private Smoke-Prüfung bestanden,
Ausgangsversion wiederhergestellt und per Management-API/Laufzeit-ID bestätigt.
Alle sechs QA-Quelltabellen danach erneut nach Zahl und Prüfsumme identisch.

Der erste Lauf 42591696625 bestand bereits die Dateiprüfung und stellte die
Ausgangsversion wieder her, brach aber bei der sofortigen Nachkontrolle ab.
Lesende Diagnose 42592201712 bestätigte Wechsel und Rückkehr. Die begrenzte
Wartezeit auf bekannte Zwischenzustände behebt diese Bestätigung; kein
Schreibaufruf wird wiederholt und kein fremdes Deployment überschrieben.
Der bisherige strenge Anbieter-Manifestvergleich bleibt unverändert.

## Historischer Worlds-Produktivweg – 15. November 2026

Dieser Abschnitt dokumentiert die Freigabevorbereitung vom 15. November. Die
aktuelle produktive Abnahme und offenen Punkte stehen am Anfang dieser Datei.

Der allgemeine Cloudflare-Upload erhält nun vorhandene Dashboard-Variablen.
Worlds lässt sich nur über einen eigenen Produktionsmodus aktivieren; dieser
akzeptiert ausschließlich die fest geprüfte Slop-Datenbank und kontrolliert vor
dem echten Upload alle erforderlichen Worlds-Tabellen. Ein lokaler Trockenlauf
bestätigte bestehende Spiel-/HF-Bindings plus die vier exakten Worlds-Bindings,
ohne Upload. **181/181 ausgeführte Tests** (ein unveränderter CI-Artefakttest
planmäßig übersprungen) und Build bestanden. Produktion wurde nicht verändert.

Die Deployment-Rücknahme war geprüft. Zu diesem Zeitpunkt offen:
unterstützter globaler Logout, Kontolöschung, sichere Eigentumsnachweise für die
übrigen Profile, neue lokale Profile aus zentralen Identitäten und reale
HF-/Rollenabnahme vor produktiver Aktivierung. Kein allgemeiner Import fremder
Sessions oder Passwort-Hashes in Managed Auth nachgewiesen. Zentraler Login
ersetzt keine Eigentumsprüfung und schaltet keine Generierung frei.

Damals erfasst: 13 Profile, davon 9 ohne Passwort, 15 Spieler, 4 Runden,
2 Stimmen, 4 Videos; **0 produktive Worlds-Zuordnungen**. Nächster Schritt ist der
vollständige normale Konto-/Migrationsablauf, danach kontrollierter produktiver
Rollout mit eigener Berechtigung für den produktiven Worker. Der begrenzte
Testworker-Token wird dafür nicht wiederverwendet.
