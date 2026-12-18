# Plan – Phasen, Scope und Gates

Dieser Plan ersetzt die zwei widersprüchlichen Phasenlisten aus dem GDD (siehe `REVIEW.md`, K3). Aufwände sind **grobe Schätzungen** (±50 %) für eine Person mit AI-Unterstützung, in Arbeitsstunden. Nach Gate A neu schätzen.

## 1. Grundprinzipien

1. **Greybox zuerst, Kunst später.** Gameplay mit Kapseln/Würfeln bauen, dann Assets einsetzen. Spart verworfene Arbeit.
2. **Immer spielbar.** Jede Phase endet mit einem lauffähigen, deploybaren Build.
3. **Gates statt Hoffnung.** An drei Stellen wird bewusst entschieden: weiter, nachbessern oder Scope kürzen.
4. **Daten statt Hardcode.** Items, Gegner, Quests, Weltobjekte in JSON mit stabilen IDs.
5. **Budgets von Anfang an.** FPS, Draw Calls, Download-Größe in jeder Phase messen.
6. **Content-Stop-Regel:** Neuer Content erst, wenn das System dafür steht und getestet ist.

## 2. Scope-Stufen

| Stufe | Inhalt | Spielzeit |
|---|---|---|
| **MVP / Vertical Slice** | Strand, Waldstück, Lager, Höhle (klein), 2 Gegnertypen (Waldkreatur, Banditenführer als Mini-Boss), 1 NPC, 1 Truhe, 1 Quest, Inventar light, Save/Load | ~15 min |
| **v1.0 „Kern"** | ~700 m Insel, 6 Regionen (Dorf/Gebirge klein), 3 Gegnertypen + Boss, ≥ 2 Rätselbereiche, Nebenquests, Karte, Audio, Story mit zwei Epilogen | 1–1,5 h |
| **v1.x „Voll"** | GDD-Zielwerte: größere Insel, Klettern, Lichträtsel, Bogen, Schwimmen/Tauchen, mehr Orte | 3–5 h |

## 3. Referenzhardware & Qualitätsziele

- **Min-Referenz:** Laptop mit integrierter GPU (Apple M1 / Intel Iris Xe), 1080p, aktuelles Chrome/Firefox/Safari → **≥ 30 FPS**.
- **Ziel:** Mittelklasse-Desktop-GPU → **60 FPS**.
- **Budgets:** ≤ 300 Draw Calls, ≤ 1,5 Mio. sichtbare Dreiecke, ≤ 1 dynamisches Schattenlicht, **Initial-Download ≤ 30 MB**, Gesamt ≤ 100 MB.
- **Browser:** WebGL 2 (Chrome, Edge, Firefox, Safari). Kein WebGPU, kein Mobile.

## 4. Phasenübersicht

| # | Phase | Ergebnis | Aufwand (h) | Gate |
|---|---|---|---|---|
| 0 | Setup & Pipeline | Leere Szene live gehostet, Debug-Tools | 8–15 | |
| 1 | Greybox-Bewegung | Kapsel läuft/springt über Heightmap, Kamera | 20–35 | |
| 2 | Spielgefühl | Echte Figur mit Animationen, polierte Steuerung & Kamera | 25–40 | **Gate A** |
| 3 | Welt-Slice | Stilisierter Küsten-/Waldausschnitt, Wasser, Vegetation | 30–50 | **Gate B** |
| 4 | Kampf & Gegner | Schwert, Treffer, 2 Gegner, Tod/Respawn, Lock-On | 35–55 | |
| 5 | Systeme | Interaktion, Inventar, Truhen, NPC/Dialog, Quests, HUD | 40–60 | |
| 6 | Mission, Save & Menüs → **MVP** | Komplette erste Mission, Speichern/Laden, Menüs | 25–40 | **Gate C (MVP)** |
| 7 | Weltausbau | Alle Regionen grob, Karte, Aussichtspunkte, Dorf | 80–140 | |
| 8 | Rätsel, Höhlen & Tempel | Innenraum-Szenen, Schalter/Platten/Kisten, Schlüsselgegenstände | 80–130 | |
| 9 | Story, Bosse, Nebenquests | Hauptgeschichte, Wächter-Boss, Vulkan, Epiloge | 80–140 | |
| 10 | Politur & Release | Audio, Performance, Tests, Deploy → **v1.0** | 50–90 | **Gate D (Release)** |

**Summe MVP (0–6):** ≈ 185–295 h · **Summe bis v1.0:** ≈ 475–800 h.
Bei ~10 h/Woche: MVP in ~4–7 Monaten, v1.0 in ~1–1,5 Jahren. Wenn das zu lang ist: Scope kürzen (Abschnitt 7), nicht Qualität.

## 5. Phasen im Detail

### Phase 0 – Setup & Pipeline
**Ziel:** Fundament, auf dem man ohne Reibung arbeitet.
- Vite + TypeScript (strict) + Three.js, ESLint/Prettier, Vitest.
- Statisches Hosting (GitHub Pages/Netlify) mit automatischem Deploy aus `main`.
- Debug-Overlay: FPS, Draw Calls, Dreiecke, Position; Fly-Cam; Parameter-GUI (lil-gui).
- Asset-Ordnerstruktur, `ASSET_LICENSES.md`, GLB-Komprimierung (gltf-transform: Draco/Meshopt, KTX2).
**Abnahme:** Leere Szene mit Würfel läuft live unter einer URL, Debug-Overlay zeigt Werte.

### Phase 1 – Greybox-Bewegung
**Ziel:** Eine Kapsel bewegt sich glaubhaft durch ein Gelände.
- Game Loop mit **festem Zeitschritt (60 Hz)** + Render-Interpolation, Delta-Klemmung, Pause bei Tab-Wechsel.
- Input-Abstraktion (Aktionen statt Tasten), Pointer Lock, `event.code`, Kontextmenü aus.
- Heightmap-Terrain (aus PNG), Bodenhöhe/Normale analytisch, Slope-Limit.
- Kinematischer Controller: Beschleunigung, Gehen/Rennen, Schwerkraft, Sprung, Drehung in Laufrichtung.
- Third-Person-Kamera (Orbit, Dämpfung) – Kollision folgt in Phase 2.
**Abnahme:** Man kann 5 min über ein Testgelände laufen; keine Bodendurchdringung; 60 FPS.

### Phase 2 – Spielgefühl (Gate A)
**Ziel:** Bewegung macht Spaß, auch ohne Aufgabe.
- Stil festlegen (E4), echte Figur (GLB) einbinden, Animationsstate-Machine: Idle/Walk/Run/Jump/Fall/Land.
- Coyote-Time, Jump-Buffer, Landeverzögerung, Ausdauer fürs Rennen.
- Kamera: Sphere-Cast-Kollision, sanfte Annäherung, Mausempfindlichkeit/Invertierung einstellbar.
- Statische Kollisionen (Box/Zylinder) mit Wänden, Stufen, Rutschen entlang von Wänden.
- Erstes Interaktionsobjekt („E drücken").
**Gate A – Spielgefühl:** 3–5 externe Tester laufen/springen; Feedback „fühlt sich gut an" oder gezielt nachbessern. **Nicht weiter, bevor das stimmt.**

### Phase 3 – Welt-Slice (Gate B)
**Ziel:** Ein Ausschnitt sieht nach „unserem Spiel" aus und läuft schnell.
- Splatmap-Terrain-Material (Sand/Gras/Fels/Weg), Toon-Shading, Himmel, Nebel, Sonne.
- Wasser (einfacher Shader mit Tiefenfärbung/Schaum), Strand, Wrack.
- Vegetation und Steine per `InstancedMesh`, Wind im Vertex-Shader, Platzierung per Regeln (Höhe/Neigung/Maske).
- Wegenetz, kleine Ruine, Höhleneingang (nur Eingang), Truhe.
- `world.json`-Loader mit IDs, Debug-Editor-Basis.
**Gate B – Look & Performance:** 60 FPS auf Zielhardware / ≥ 30 FPS auf Referenzlaptop, Draw-Call-Budget gehalten, Stil gefällt.

### Phase 4 – Kampf & Gegner
- Schwertangriff mit Kombo (Animation-Events als Trefferfenster), Hitboxen, Schaden, Knockback, Hit-Stop.
- Block (Schild), Ausweichrolle mit Unverwundbarkeitsfenster, Lock-On.
- Gegner-FSM (Idle/Patrol/Detect/Chase/Attack/Recover/Return), Sicht per Winkel + Raycast, Patrouillenpunkte.
- Gegnertypen: Waldkreatur, Bandit (blockt), danach Banditenführer als Mini-Boss.
- Gesundheit, Tod, Respawn, Lebensanzeige, Trefferfeedback (Flash, Partikel, Sound).
**Abnahme:** Ein Kampf gegen 2–3 Gegner ist fair, lesbar und wiederholbar gewinnbar und verlierbar.

### Phase 5 – Systeme
- Interaktionssystem (Prompt, Priorität, Reichweite), Truhen, Pickups.
- Items aus `items.json`, Raster-Inventar, Ausrüsten, Tränke benutzen.
- Dialogbox, NPC, **Quest-Manager** (datengetrieben, Events aus EventBus), Questanzeige im HUD.
- HUD: Herzen, Ausdauer, Waffe, Interaktionshinweis, Questziel.
**Abnahme:** Quest vom NPC annehmen → Ziel erledigen → Belohnung, nur über Daten definiert.

### Phase 6 – Mission, Save & Menüs → MVP (Gate C)
- Startsequenz, Tutorial-Hinweise im Spiel, komplette erste Mission (siehe GDD 8.2, ergänzt um NPC als Questgeber).
- Save/Load (IndexedDB, `schemaVersion`), Autosave bei Truhen/Quests, 1 Slot.
- Titelmenü, Pausenmenü (an `pointerlockchange` gekoppelt), Einstellungen (Lautstärke, Empfindlichkeit).
- Basis-Audio: Schritte, Schwert, Treffer, Truhe, Ambient-Loop.
**Gate C – MVP:** 3 externe Tester spielen ohne Hilfe die Mission durch (~15 min), speichern, laden, keine Blocker-Bugs. **Entscheidung:** Lohnt sich v1.0? Scope für Phasen 7–10 bestätigen oder kürzen.

### Phase 7 – Weltausbau
- Insel auf Zielgröße, Regionen grob (Küste, Wald, Dorf, Gebirge, Ruinen, Vulkan), Wege und Sichtlinien (Landmarken).
- Weltkarte (Render-to-Texture), Nebel der Erkundung, Aussichtspunkte, Markierungen.
- Dorf mit Händler, Bewohnern (statisch/einfaches Wandern).
- Objekt-/Gegner-Streaming nur, wenn Messungen es verlangen.

### Phase 8 – Rätsel, Höhlen & Tempel
- Innenraum-Szenen (Laden/Entladen, Überblendung, eigene Beleuchtung/Kamera).
- Mechaniken: Schalter, Druckplatten, schiebbare Kisten, Türen, Fackeln, Schlüsselgegenstände.
- Mindestens 2 Rätselbereiche (1 Tempel, 1 Höhle), Aussichts-/Bewegungsrätsel im Freien.
- Weltflags für sichtbare Veränderung (Brücke repariert, Tor offen).

### Phase 9 – Story, Bosse, Nebenquests
- Hauptquest-Kette (5 Kapitel), Ruinen-Lore (Inschriften/Hinweise), Dorf-Quests.
- Wächter-Boss (Phasen-Muster), Vulkanfestung, Endentscheidung mit zwei Epilogen.
- Herzcontainer/Ausdauer-Belohnungen, Truhenverteilung, Balancing-Durchlauf.

### Phase 10 – Politur & Release (Gate D)
- Musik und vollständiger Sound, Mixing; Animationen und Effekte nachschärfen.
- Performance: Messung, LOD, Culling, Texturen/Meshes komprimieren, Ladezeiten.
- Tests (Logik), Browser-Matrix, Hardware-Stichprobe, Bugfix-Sprint.
- Lokalisierung (DE/EN-Strings), Rebinding, Credits/Lizenzen, Deploy.
**Gate D:** Definition of Done aus `VISION.md` §10 erfüllt, keine Blocker-Bugs.

## 6. Risikoregister

| Risiko | Wahrsch. | Wirkung | Gegenmaßnahme |
|---|---|---|---|
| Content-Aufwand sprengt Zeitplan | hoch | hoch | Scope-Stufen, Gates, Content-Stop-Regel |
| Asset-Stil uneinheitlich | mittel | hoch | Eine Asset-Familie, `ASSET_LICENSES.md`, Normalisierung in Blender |
| Kamera/Kollision fühlt sich schlecht an | mittel | hoch | Phase 2 mit Tester-Gate, Parameter live tunen |
| Performance auf iGPU | mittel | hoch | Budgets, Messung ab Phase 0, Instancing, Schattenbudget |
| Save-Kompatibilität bricht | mittel | mittel | `schemaVersion`, Migrationen, Tests |
| Animation-Retargeting | mittel | mittel | Asset-Pack mit passendem Rig wählen, nicht mischen |
| Browser-Eigenheiten (Pointer Lock, Audio-Autoplay) | hoch | niedrig | Früh testen, Klick-zum-Start-Screen |
| Motivationsverlust | mittel | hoch | Kleine spielbare Builds, regelmäßig Tester |

## 7. Wenn es zu lang wird – Kürzungsreihenfolge

1. Weltkarte auf statisches Bild reduzieren (kein Nebel).
2. Dorf auf 3 Häuser + 1 Händler.
3. Gebirge nur als Terrain + 1 Aussichtspunkt.
4. Nebenquests auf 2.
5. Boss mit 1 Phase.
6. Ein Tempel statt zwei (bleibt: ≥ 2 Rätselbereiche durch Höhle).

Nicht kürzen: Spielgefühl (Phase 2), Speichern, Audio-Grundlage.

## 8. Arbeitsweise mit AI-Unterstützung

- Pro Phase: kleine Aufgaben, jeweils mit klarem „Fertig, wenn …" (siehe `BAU.md`).
- Nach jeder Aufgabe lauffähiger Stand + Commit; Regeln/Entscheidungen in `docs/` nachführen.
- AI nutzen für: Boilerplate, Shader-Gerüste, Datenformate, Tests, Refactorings.
- Selbst entscheiden/prüfen: Spielgefühl, Parameterwerte, Stil, Balancing, Lizenzen.
