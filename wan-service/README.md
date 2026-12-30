# Official controlled endpoint – not released for public inference

Stand1.11.: `app.py` ist ein ausführbarer Gradio-/FastAPI-Adapter mit einem
**explizit anderen** offiziellen Wan2.2-TI2V5B-Profil. Alte Merge-Vorbereitung
bleibt unten als historische Referenz erhalten; sie ist kein Ersatzprofil.

- `official-model-lock.json`:20 Dateien/34.201.418.400Bytes, offizieller Wan-AI-
  Snapshot b8fff7315c768468a5333511427288870b2e9635, Apache2.0 laut Modellkarte.
  Kleine Konfigurationen unabhängig gehasht; große Gewichte nur HF-LFS-Hashes,
  noch nicht geladen. Vor nativem Laden alle lokalen Dateien hashen, Symlinks
  und unaufgeführte Dateien ablehnen (auch alternative kanonische Gewichte).
- Eigenes fixes Profil:50Schritte/121Frames/24fps/Guidance5/UniPC-Shift5,
  `large`,120Sekunden harte GPU-Laufzeitgrenze. **Keine Laufzeitmessung** und
  kein4-/8-Schritt-Lightning-Modell. Das Spiel muss ausdrücklich
  `AI_PROVIDER_CHAIN=wan22-official` konfigurieren; gemischte Fallbackketten
  werden verweigert. Alte Spielräume behalten ihr vorhandenes Profil.
- Jeder Aufruf braucht einen persönlichen Bearer-Zugang, der vor GPU-Zuteilung
  bei HF geprüft wird, und einen signierten, zeitlich begrenzten Auftrag für
  genau Konto/Bild/Prompt/Seed/Modell. Betreiber-HF-Tokens im Prozess sind verboten.
  Lokales SQLite-Journal und eine einmalige Freigabe im Cloudflare-Services-DO
  verhindern auch nach einem Space-Rebuild die erneute Zuteilung. Bei unklarer
  Freigabeantwort kein GPU-Aufruf/Neuversuch. HF-Abrechnung bleibt unbestätigt.
- Für die begrenzte Abnahme prüft der öffentliche Producer das persönliche
  Gratiskonto und dessen Restbudget erneut nach der Gradio-Wartezeit. Beide
  Hub-Abfragen verwenden denselben persönlichen Zugang wie der Auftrag. Fehlen
  ein Run oder 120 freie Sekunden, startet keine Inferenz und es wird kein
  Prüfplatz reserviert. Ein bereits per Permit bestätigter Upload wird auch
  bei dieser Ablehnung entfernt. Die Prüfung ersetzt keinen Abrechnungsbeleg.
- Ergebnisse liegen privat und werden nur mit kurzlebiger kryptografischer
  Dateifreigabe abgerufen; generische Gradio-Dateirouten sind gesperrt. Nach15min
  bereinigen. Export H.264/yuv420p/faststart;121Frames dauern5,0417s. Danach muss
  die Spielseite weiterhin die komplette Ausgabemoderation bestehen.
- `requirements-space.txt` fixiert die vollständige Linux/Python3.12-Auflösung
  samt Paket-Hashes. Konkreter Konflikt behoben: Gradio6.31 und Transformers4.57
  verwenden inkompatible Hub-Versionen. Endpoint-Profil verwendet ausdrücklich
  Diffusers0.42.1/Transformers5.22.1/Hub2.4.0. Native CUDA-Kompatibilität bleibt
  ungetestet; CPU-HTTP-Prüfungen verwenden keine Modellgewichte/keine GPU.

Vorbereitung:

```sh
node --import tsx tools/package-wan-producer.mts
# Erst mit gezieltem HF_DEPLOY_TOKEN und geprüfter Paketdatei:
node --import tsx tools/deploy-wan-producer.mts --upload-paused-space --package .local/wan-producer-package-...
```

Der Uploader ist auf den bestehenden privaten pausierten Test-Space beschränkt,
aktiviert kein Modell/GPU/Hardware und kopiert ausschließlich neun geprüfte
Dateien. Keine .env/Tokens/Gewichte gelangen in das Paket. HF_DEPLOY_TOKEN dient
nur der Bereitstellung und wird niemals für persönliche Generierung verwendet.
Vier alte reine Prototype-Helfer bleiben erhalten. Der neue Endpunkt importiert
sie nicht; der Uploader prüft ihre tatsächlich gelesenen SHA256 vor jeder Änderung.
Insbesondere wird der alte AOTI-Downloadpfad nicht mehr ausgeführt. Weitere oder
geänderte ausführbare Dateien/Build-Eingaben werden abgewiesen statt gelöscht.
Danach explizite Gewichts-Vorbereitung auf geeignetem kostenlosem Host mit
mindestens34,2GB freiem Speicher plus Reserve, kein Download auf dem Mac nötig:

```sh
python prepare_official.py --download-public-snapshot --destination models/official
```

Für die gesondert freigegebene **ausschließlich externe** Initialisierungsprüfung:
erst das geprüfte Paket im pausierten Space bereitstellen, dann
`tools/prepare-wan-space.mts --prepare-free-remote-only --revision <HF-Quell-SHA>`.
Der Helfer prüft den privaten pausierten Space, unveränderte kostenlose ZeroGPU-
Hardware, übereinstimmenden Vorbereitungscode und die produktive Generierungssperre.
Er setzt ausdrücklich `WAN_PREPARATION_ONLY=yes` und startet nur diesen Space.
ZeroGPU verlangt eine registrierte GPU-Funktion beim Start. Im Vorbereitungsmodus
bleibt diese privat und von sämtlichen Anfragepfaden getrennt; die Generierungsroute
weist außerdem ausdrücklich vor einem Funktionsaufruf ab. Es wird **kein GPU-Auftrag
gestartet**. Gewichte landen nur im
temporären HF-Dateisystem, nicht auf dem Mac; kein Bucket/Bezahlspeicher wird gebucht.
Der lokale Download bleibt ein separater, nicht ausgeführter manueller Befehl.
Ein Neustart ist noch kein Beleg für ausreichenden Speicher oder native Kompatibilität:
die Remote-Prüfereignisse und `/healthz` müssen dies tatsächlich bestätigen.

Voraussetzungen für tatsächliche Aktivierung: geprüftes kostenloses ZeroGPU-
Hosting, native Installation/Artefaktprüfung, qualifizierter Moderator,
WAN_PRODUCER_SECRET auf Spiel und Producer, nach Deployment genau gepinnte
WAN_SPACE_REVISION sowie gesonderte GPU-Freigabe. Private-Space-Zugriff des zweiten
Kontos muss geklärt sein; kein automatischer Wechsel zur öffentlichen Sichtbarkeit.
`WAN_ENABLE_MODEL_LOADING` bleibt standardmäßig deaktiviert, `/config` behauptet
dann keine geladene Modellidentität. Vorhandene Produktion bleibt blockiert.

### Gemessener HF-Buildvertrag, 2.11.

Der erste Remote-Build auf c865a604 scheiterte vor dem Modellstart: HF ergänzt
`gradio[oauth,mcp]`, Torch, Uvicorn, Websockets und Spaces als Installationsargumente.
Diese kollidierten mit dem Hashmodus der alten requirements.txt. Die zusätzlichen
Gradio-Extras verlangen außerdem Pydantic<=2.12.5; die ursprüngliche Auflösung
ohne Extras hatte2.14.2 gewählt. Jetzt enthält der vollständige Lock auch die
Plattform-Extras, mit Pydantic2.12.5/Core2.41.5; sonstige bestehende Versionen
blieben erhalten. HF installiert ihn als `pre-requirements.txt` mit Hashprüfung.
Die anschließende `requirements.txt` enthält exakt dieselben Versionen ohne
Hashes, damit die von HF angehängten Argumente bereits erfüllte Anforderungen
vorfinden. Paketbau und Regression prüfen die Gleichheit beider Listen.
Kein Runtime-pip, keine Modellalternative und keine Lockerung der Spiel-Sperre.
HF-Basisimage/Builder bleiben eine externe Vertrauensgrenze; eine erfolgreiche
Auflösung oder Installation attestiert nicht deren gesamte Lieferkette.

## Historischer Merge-Kern (nicht das offizielle Endpoint-Profil)

This package replaces the prototype's mutable model selection, runtime installers,
unpinned AOTI downloads and scheduler switches with a local, verified model core.
It **does not expose a web endpoint, allocate ZeroGPU, qualify moderation, attest
HF billing or change the game release gate**. Do not deploy the private prototype
or advertise this package as a qualified provider.

## Verified preparation

- Existing MotionBoost merge and immutable revision are explicit in `model-lock.json`.
  This is **not** the official Wan checkpoint. All 22 required files have pinned
  sizes/SHA-256: small configurations were retrieved and hashed locally; large
  weights use HF's reported LFS size/hash and were not downloaded or independently
  hashed. Actual weight verification happens only in `verify_directory`.
- `producer.py` checks every local file before native loading; missing/corrupt
  weights, symlinks, executable artifacts, unapproved pipeline components and
  recipe drift fail. Loading uses local files only and safetensors, with no hub
  token or remote custom code. No random/automatic model or LoRA fallback.
- Fixed UniPC/shift3, boundary0.9, guidance1, explicit seed, four/eight steps,
  81 frames at16fps and bounded input dimensions. Exact moderated prompt is retained.
  FP8 transformers/int8 text encoder follow the inspected prototype's recipe;
  compatibility, transient memory, actual quality and speed are **not** proven.
  The three input sizes exactly match the app's 832×624/624×832/640×640 contract;
  a CPU regression checks that shared contract against the actual TypeScript file.
- Explicit H.264/yuv420p MP4 encoder. Encoded synthetic frames can test this
  encoder independently, but cannot qualify real Wan inference or prompt adherence.
- `requirements.txt` is a hash-pinned full dependency resolution for Linux x86_64,
  Python3.12, generated by uv0.9.7. Resolution is not a native installation test.
  No runtime `pip install`, `torch.compile` or downloaded AOTI binary is used.

## CPU checks (no downloads/GPU)

```sh
cd wan-service
python3 -m unittest -v test_producer.py
python3 producer.py
```

## Preconditions before a GPU trial or endpoint integration

1. Resolve the model's license/provenance: the queried immutable model metadata
   has no declared license. No license approval has been inferred from Wan upstream.
2. Check actual free hosting capacity. The locked artifacts total **68,788,615,789
   bytes**; the CPU memory/disk requirement and 48GB `large` runtime fit are not
   verified. Do not download these weights automatically or switch to paid hardware.
3. Install only the frozen requirements into an isolated Linux environment and
   verify all weights there. Hash verification covers files; it is not remote
   cryptographic attestation of a third party's live GPU or loaded tensors.
4. Integrate the qualified input/output moderator, private quarantine, durable
   job/recovery boundaries and explicit per-caller HF authentication into an
   endpoint adapter. Declare `slop_model` in `/config` only after verified loading;
   bind the new Space source/runtime SHA in the existing strict game contract.
5. Only after separately scoped approval: test the actual ZeroGPU hardware with
   harmless input, two personal grants and before/after quota observations.
   Never present aggregate quota change as a per-job billing receipt.

There is no silently substituted cheaper model. A smaller official checkpoint
would need an explicit different recipe, parameters, budget calibration and quality
qualification. Existing production remains on its verified blocked release.


### Nativer ZeroGPU-Start

Befristete Worker-Versionen müssen `LIVE_VALIDATION_MODERATION_SECRET`
als eigenes Cloudflare-Secret mit dem vom Gateway geprüften Wert binden.
Die lokale Gateway-Prüfung allein bestätigt die Cloudflare-Bindung nicht.
Der befristete Worker nutzt für das Prüfgateway ausschließlich diesen
Schlüssel. Die reguläre Moderation verwendet weiter `MODERATION_SECRET`.
Beim Versions-Upload nur das ausdrücklich vorgesehene einzelne Secret
übergeben. Die bestehende Freigabe und Rückkehrversion weiter prüfen.

Der kontrollierte Space nutzt die gepinnte SDK-Version `spaces==0.52.1`.
Das ZeroGPU-Middleware initialisiert den Scheduler beim Start der geschützten
ASGI-App. Falls das Middleware bei geladenem Modell im HF-Space fehlt, bricht
der Start ab. Gradio-SSR, MCP und der Gradio-Browserverlauf sind deaktiviert.

Im öffentlichen Validierungs-Space ist im Vorbereitungsmodus ein nativer
HF-Login mit einer gefilterten Prüfung des Scheduler-Kontexts möglich. Die
Prüfung startet keinen GPU-Auftrag. Ein erhaltener Scheduler-Kontext allein
belegt weder die Zuordnung zum Spielerkonto noch die Abrechnung. Die
Produktionsfreigabe erfordert weiterhin einen separaten Live-Nachweis.

Im Vorbereitungsmodus kann die lokale HF-Prüfseite mit
`node --import tsx tools/hf-preflight.mts --compare-wan-proxy` zusätzlich
den Proxy-Kontext am Eingang des Validierungs-Spaces prüfen. Beide
Testkonten autorisieren sich direkt bei Hugging Face. Der Vergleich nutzt
sechs signierte Leseabrufe in der Reihenfolge anonym, A, B, A, B, anonym.
Der Space prüft die beiden genehmigten persönlichen Gratis-Konten und
antwortet mit Vergleichswerten. Temporäre Prüfsummen verbleiben im RAM
des Spaces und werden nach Abschluss oder Ablauf verworfen. Ein
unterschiedlicher Proxy-Kontext allein weist keine Zuordnung einer
GPU-Zuteilung oder persönliche Kontingentabbuchung nach.

### VACE-Vergleich mit dem freigegebenen Bodenball

`vace_floor_ball.py` bereitet vier Bodenanker und zwei Sprunganker aus dem
bereits geprüften synthetischen Ausgangsbild vor. Die Eingabe bindet die
exakte Bildprüfsumme und den unveränderten Prompt. Schwarze Maskenbereiche
sind Bildvorgaben. Der weiße Bereich am früheren Kontaktpunkt soll vom
Modell ergänzt werden. Alle Zwischenbilder bleiben dem Modell überlassen.

```bash
python wan-service/vace_floor_ball.py "$REVIEWED_FLOOR_BALL" "$NEW_PRIVATE_PREVIEW_DIR"
```

Der Befehl erzeugt nur die sechs Bild- und Maskenpaare sowie einen
Prüfbeleg. Das Ausgabeformat für einen späteren echten Auftrag übernimmt
die bestehenden 121 H.264-Frames bei 24 Bildern pro Sekunde. Die zeitliche
Umrechnung wiederholt vorhandene Frames und erzeugt keine neue Bewegung.

Die VACE-Revision und alle 17 erforderlichen Dateien sind im Modell-Lock
gebunden. Der spätere private Lauf benötigt ungefähr 19,04 GB flüchtigen
Platz für diese Dateien, zusätzlich zu Laufzeit und Reserve. Die tatsächliche
ZeroGPU-Laufzeit und die Kontingentzuordnung für diese Variante sind offen.
Der Adapter besitzt keinen HTTP-Einstieg. Ein künftiger befristeter
Prüfpfad muss weiterhin die identischen Eingaben moderieren, ein persönliches
Gratis-Kontingent für genau einen Auftrag bestätigen und die Ausgabe vor
der Wiedergabe prüfen. Die vorbereiteten Anker belegen keine Modellqualität.

Die native Maskenverarbeitung von Diffusers 0.42.1 reduziert 81 Zeitpunkte
auf 21. Bei Einzelbildern bleiben nur die Positionen 10 und 13 im Masken-
Tensor erhalten. Mit je einem Nachbarbild davor und danach sind es 0, 3,
6, 10, 13 und 20. Der CPU-Test mit SLOP_VACE_NATIVE_CPU_FIXTURE prüft beide
Fälle am freigegebenen PNG ohne Gewichte. Das betrifft nur den VACE-Versuch.
