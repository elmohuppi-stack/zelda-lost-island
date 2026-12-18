# Bau – Technische Bauanleitung

Konkrete Umsetzung der Phasen aus `PLAN.md`. Hier stehen Architekturentscheidungen, Konventionen, Datenformate und pro Phase die Bauschritte mit „Fertig, wenn …".

## 1. Architekturentscheidungen (ADR-Kurzform)

| ID | Entscheidung | Begründung | Ausstieg |
|---|---|---|---|
| ADR-01 | TypeScript (strict), Vite, Three.js, WebGL 2 | Typen helfen bei vielen vernetzten Systemen; WebGPU unnötig | – |
| ADR-02 | Fester Simulationsschritt 60 Hz, Rendering interpoliert | Reproduzierbares Spielgefühl, stabile Hitboxen | – |
| ADR-03 | Eigene Kollision: Heightmap analytisch + Primitive (Box/Zylinder/Kapsel) im Hash-Grid; Raycast/Sphere-Cast für Kamera & KI | Einfach, schnell, kontrollierbar | `three-mesh-bvh` für Meshes, später Rapier bei beweglicher Physik |
| ADR-04 | Gelände = 16-Bit-Heightmap-PNG + Splatmap-PNG + `world.json` | Handgestaltet, versionierbar, Tool-unabhängig | Blender-Mesh-Export für Sonderfälle |
| ADR-05 | Innenräume als separate Szenen (laden bei Betreten) | Einfache Beleuchtung/Kamera, gute Performance | – |
| ADR-06 | Entitäten als einfache Klassen + EventBus, **kein ECS** | Überschaubare Größe, schneller Einstieg | ECS nur bei nachgewiesenem Bedarf |
| ADR-07 | Persistenz: IndexedDB, `schemaVersion`, stabile IDs, JSON-Export | Robust, migrierbar | – |
| ADR-08 | Eingabe über Aktionsabstraktion (Tastatur/Maus jetzt, Gamepad später) | Gamepad ohne Umbau möglich | – |
| ADR-09 | Assets: CC0-Pack-Familie, GLB mit Meshopt/Draco + KTX2 | Einheitlicher Stil, kleine Downloads | KI-Props nach Blender-Normalisierung |
| ADR-10 | UI als HTML/CSS-Overlay (kein Canvas-UI) | Barrierefrei, schnell zu bauen, Layout/Fokus gratis | – |

## 2. Projektstruktur (angepasst gegenüber GDD 7.2)

```text
src/
├── main.ts
├── core/            Game, GameLoop (fixed step), SceneManager, AssetManager, EventBus, Time
├── input/           InputManager, Actions, Bindings (Tastatur/Maus, später Gamepad)
├── collision/       HeightField, Colliders, SpatialHash, Raycast, SphereCast
├── world/           World, Terrain, Water, Sky, Environment, Vegetation, WorldObjects, WorldFlags
├── player/          Player, PlayerController, PlayerMovement, PlayerCombat, PlayerAnimation
├── camera/          ThirdPersonCamera
├── enemies/         Enemy, EnemyAI (FSM), EnemyManager, EnemyTypes
├── combat/          CombatSystem, HitDetection, DamageSystem
├── interaction/     InteractionSystem, Interactable
├── puzzles/         Switch, PressurePlate, PushBlock, Door  (ab Phase 8)
├── quests/          QuestManager, Dialogue
├── inventory/       Inventory, Item, Equipment
├── ui/              HUD, InventoryUI, MapUI, MenuUI, DialogUI
├── audio/           AudioManager (Howler/WebAudio), Musik-Crossfade
├── save/            SaveManager, migrations/
├── debug/           DebugOverlay, FlyCam, TuningGUI, WorldEditor
└── data/            items.json, enemies.json, quests.json, world.json, strings.de.json, strings.en.json

public/  models/ textures/ audio/ heightmaps/
docs/    VISION.md PLAN.md BAU.md REVIEW.md
tools/   Skripte (Heightmap-Generator, Asset-Optimierung)
tests/   Vitest für reine Logik (Quests, Inventar, Save, FSM)
```

## 3. Game Loop (verbindlich)

```text
accumulator += clamp(frameDelta, 0, 0.1)
while accumulator >= STEP (1/60):
    input.snapshot()            // Aktionen für diesen Schritt
    player.update(STEP)         // Bewegung, Kombo, Ausdauer
    collision.resolve()         // gegen Terrain & Statik
    enemies.update(STEP)        // FSM, Sicht, Angriffe
    combat.update(STEP)         // Hitboxen, Schaden
    interaction.update(STEP)
    quests/flags/events.flush()
    accumulator -= STEP
alpha = accumulator / STEP
render(alpha)                   // Interpolation von Position/Rotation
animation.update(frameDelta)    // Mixer mit realer Zeit
hud.update()
```

Regeln: Keine Spiellogik im Render-Callback. Alles Zeitabhängige über `dt`. Bei `visibilitychange` pausieren.

## 4. Konventionen

- **Einheiten:** 1 Three.js-Einheit = 1 Meter. Spielerhöhe ≈ 1,7 m, Kapselradius 0,35 m.
- **Koordinaten:** +Y oben; Weltursprung = Inselmitte; `world.json` in Metern.
- **IDs:** Alles Persistente hat `id` (`chest_beach_01`, `camp_forest_a`, `npc_merchant`). IDs ändern sich nie.
- **Tasten:** `event.code` (`KeyW`, `Space`). Aktionen: `moveForward`, `jump`, `attack`, `block`, `interact`, `lockOn`, `dodge`, `inventory`, `map`, `pause`.
- **Daten:** JSON mit Schema-Validierung (z. B. zod) beim Laden – fehlerhafte Daten brechen früh und laut.
- **Strings:** Keine Texte im Code, nur Schlüssel (`ui.interact.open`).
- **Assets:** Benennung `kategorie_name_variante.glb`; Maßstab/Pivot prüfen; alle in `ASSET_LICENSES.md` mit Quelle, Lizenz, Datum.
- **Commits/Branches:** Eine Aufgabe = ein Commit; `main` immer lauffähig.

## 5. Datenformate (Entwurf)

```jsonc
// world.json (Auszug)
{
  "island": { "size": 700, "heightmap": "heightmaps/island.png", "splat": "heightmaps/island_splat.png", "maxHeight": 60 },
  "objects": [
    { "id": "chest_beach_01", "type": "chest", "pos": [12.5, 0, -40], "rot": 0, "loot": ["sword_basic"] },
    { "id": "enemy_forest_01", "type": "enemy", "kind": "forest_critter", "pos": [80, 0, -20], "patrol": [[80,-20],[90,-15]] },
    { "id": "npc_old_sailor", "type": "npc", "dialog": "dlg.sailor.intro", "pos": [30, 0, -35] }
  ],
  "regions": [{ "id": "coast", "polygon": [[-350,-350],[...]] }]
}
```

```jsonc
// quests.json (Auszug)
{ "q_main_01": { "title": "quest.main01.title", "steps": [
  { "id": "talk", "type": "talk", "target": "npc_old_sailor" },
  { "id": "clear", "type": "defeat", "target": "camp_forest_a", "count": 1 },
  { "id": "return", "type": "talk", "target": "npc_old_sailor" } ],
  "reward": { "items": ["potion_small"], "flags": ["map_ruins_known"] } } }
```

```jsonc
// Savegame
{ "schemaVersion": 1, "savedAt": "...", "player": { "pos": [..], "hp": 6, "maxHp": 6, "stamina": 1 },
  "inventory": [...], "equipment": {...}, "quests": {...},
  "flags": { "camp_forest_a_cleared": true }, "openedChests": ["chest_beach_01"], "discovered": ["beach_wreck"] }
```

## 6. Bauschritte pro Phase

Jeder Schritt: **Aufgabe → Fertig, wenn …**

### Phase 0 – Setup
1. `npm create vite` (Vanilla TS), `strict: true`, ESLint/Prettier → *`npm run dev` zeigt Seite, Lint grün.*
2. Three.js-Szene mit Würfel, Resize-Handling, `devicePixelRatio` gedeckelt (≤ 2) → *Würfel dreht sich flüssig, Fensteränderung korrekt.*
3. DebugOverlay (FPS, Calls, Tris) + lil-gui → *Werte sichtbar, per Taste umschaltbar.*
4. Deploy-Pipeline → *Push auf `main` aktualisiert öffentliche URL.*
5. `ASSET_LICENSES.md`, Vitest-Setup → *`npm test` läuft.*

### Phase 1 – Greybox-Bewegung
1. `GameLoop` mit fixem Schritt + Interpolation → *Bewegungstest läuft bei 30/60/144 Hz gleich schnell.*
2. `InputManager` + Pointer Lock + Aktionen → *Klick startet Spiel; Esc/Fokusverlust pausiert; Kontextmenü weg.*
3. Heightmap-Generator-Skript (Rauschen + Inselmaske + Stempel) und `HeightField.sample(x,z)` → *Höhe/Normale an beliebigen Punkten, Test gegen Referenzwerte.*
4. Terrain-Mesh aus Heightmap (Gitter, Vertexfarben nach Höhe/Neigung) → *Insel sichtbar, Meer-Ebene.*
5. `PlayerMovement`: Beschleunigung, Gehen/Rennen, Schwerkraft, Sprung, Bodenhaftung auf Hängen, Slope-Limit → *Kapsel steigt flache Hänge, rutscht an steilen ab, springt reproduzierbar gleich hoch.*
6. `ThirdPersonCamera`: Yaw/Pitch, Distanz, Dämpfung, Pitch-Limits → *Kamera folgt ruhig, kein Ruckeln bei Sprung.*

### Phase 2 – Spielgefühl
1. Stilentscheidung (E4), Figurmodell laden, Skelett prüfen → *Figur steht korrekt skaliert im Spiel.*
2. `PlayerAnimation` (State-Machine, Crossfade) → *Idle/Walk/Run/Jump/Fall/Land wechseln ohne Pop.*
3. Coyote-Time (~0,1 s), Jump-Buffer (~0,1 s), variable Sprunghöhe → *Fühlt sich verzeihend an; Parameter live in GUI.*
4. Collider-System (Box/Zylinder/Kapsel, Hash-Grid), Kapsel-gegen-Statik mit Gleiten → *Kein Hängenbleiben an Ecken, Stufen ≤ 0,4 m werden gestiegen.*
5. Kamerakollision (Sphere-Cast, Nahclip-Ausblendung der Figur) → *Kamera sieht nie durch Wand/Fels.*
6. Ausdauer (Rennen verbraucht, Regeneration) + Interaktionsobjekt mit Prompt → *E löst Aktion aus, Hinweis erscheint/verschwindet.*
7. **Gate A** durchführen, Parameter-Preset speichern.

### Phase 3 – Welt-Slice
1. Splat-Terrain-Material (Triplanar für Fels), Toon-Lichtstufen → *Stil erkennbar.*
2. Himmel/Gradient, Sonne, Nebel (Farbe nach Tageszeit fest) → *Tiefe, keine harten Weltränder.*
3. Wasser-Shader (Tiefenfarbe, Küstenschaum, sanfte Wellen) → *Strand wirkt lebendig, <1 ms GPU.*
4. Vegetations-Platzierung (Regeln + Maske) → `InstancedMesh` pro Typ/Zelle, Wind → *≥ 5.000 Bäume/Büsche, Draw Calls im Budget.*
5. `world.json`-Loader, Objekte instanziieren, Collider aus Daten → *Truhe/Felsen/Ruine aus JSON.*
6. Schatten: nur Hauptlicht, Kaskade eng um den Spieler → *Schattenkosten gemessen und dokumentiert.*
7. **Gate B**.

### Phase 4 – Kampf & Gegner
1. Angriffs-State (Windup/Active/Recovery), Kombo-Fenster → *3-Schlag-Kombo mit Eingabepuffer.*
2. Hitboxen (Schwert-Bogen/Kapsel) nur im Active-Fenster → *Treffer registrieren genau einmal je Schlag/Gegner.*
3. `DamageSystem`: Schaden, Knockback, i-Frames, Hit-Stop → *Treffer „sitzt" spürbar.*
4. Block (Richtungs-Winkel, Ausdauer-Kosten), Ausweichrolle, Lock-On (Zielwechsel) → *Kamera & Bewegung relativ zum Ziel.*
5. `EnemyAI`-FSM als wiederverwendbare Klasse, Parameter aus `enemies.json` → *Waldkreatur (aggressiv) läuft komplett durch.*
6. Wahrnehmung: Reichweite, Sichtkegel, Raycast gegen Statik, Aggro-Verlust/Return → *Gegner „sieht" nicht durch Wände, kehrt zurück.*
7. Bandit (Block, 2 Angriffsmuster), Banditenführer (mehr HP, 3 Muster, Telegraphie) → *Kampf lesbar durch Animationen/Farben.*
8. Tod/Respawn (am letzten Rastpunkt), Lebensanzeige → *Kein Soft-Lock nach Tod.*

### Phase 5 – Systeme
1. `InteractionSystem` (nächstes Ziel, Priorität, Sichtlinie) → *Genau ein Prompt zur Zeit.*
2. `items.json` + `Inventory` (Stapel, Slots) + Tests → *Add/Remove/Stack-Grenzen getestet.*
3. `Equipment` (Waffe/Schild) wirkt auf Kampfwerte → *Wechsel ändert Schaden/Block.*
4. Truhen, Pickups, Heiltrank (Taste) → *Loot landet im Inventar, Truhe bleibt offen (ID).*
5. Dialogsystem (Zeile für Zeile, Auswahl optional), NPC → *Dialog startet/endet sauber, Spieler eingefroren.*
6. `QuestManager`: Schritttypen `talk`/`defeat`/`collect`/`reach`, EventBus-Hooks, Tests → *Beispielquest per Daten durchspielbar.*
7. HUD-Komplett (Herzen, Ausdauer, Questziel, Prompt) → *Layout nach GDD 6.1.*

### Phase 6 – Mission, Save, Menüs
1. Mission „Gestrandet" nach GDD 8.2 (Wrack → Schwert → Wald → Gegner → Truhe → Lager → Führer → Karte) → *Von Anfang bis Ende spielbar.*
2. `SaveManager` (IndexedDB), Serializer je System, Migrationen, Autosave → *Laden stellt Position, Inventar, Quest, Truhen, besiegte Gegner exakt wieder her.*
3. Titel-/Pause-/Einstellungsmenü (Fokus-/Tab-/Esc-Verhalten) → *Esc pausiert korrekt trotz Pointer-Lock-Eigenheit.*
4. Audio-Basis (Howler oder WebAudio): UI, Schritte, Schwert, Truhe, Ambient/Musik → *Audio startet nach erstem Klick.*
5. Fehlerbehandlung: Ladefehler, korrupte Saves, kein WebGL2 → *Verständliche Meldungen.*
6. **Gate C** mit Testern.

### Phase 7–10 (Kurzbauplan)
- **7 Weltausbau:** Regionen per Heightmap-Update; Landmarken (hohe Silhouetten) pro Region; Karte (Top-Down-Render + Nebelmaske, Aussichtspunkte decken auf); Dorf-Template (modulare Häuser); Streaming nur bei Bedarf.
- **8 Rätsel/Innenräume:** `SceneManager.enterInterior(id)`; Rätselbausteine (`Switch`, `PressurePlate`, `PushBlock`, `Door`, `Torch`) mit gemeinsamem `Signal`-Bus (`emit/on` über IDs); Rätsel-Zustand in Save; mindestens 2 Rätselbereiche.
- **9 Story/Bosse:** Questkette in Daten; Wächter-Boss als Skript aus 2–3 Angriffsphasen; Endentscheidung setzt Flag → Epilog-Text.
- **10 Politur:** Profiling (Chrome DevTools/Spector.js), LOD, Texturgrößen, KTX2, Ladebalken, Rebinding, Strings DE/EN, Browser-Matrix, Release.

## 7. Teststrategie

- **Unit-Tests (Vitest):** Inventar, Quest-Manager, Save-Migration, FSM-Übergänge, HeightField-Sampling, Hash-Grid.
- **Spielbarkeits-Skript:** Debug-Befehle („teleport", „give item", „set flag") für schnelles Testen.
- **Playtests:** Gate A/B/C mit 3–5 Personen, Protokoll (Stolperstellen, Wo hängen Leute?).
- **Performance:** Messpunkte (Strand, dichter Wald, Lager, Höhle) mit festen Kamera-Pfaden; Ergebnisse in `docs/PERF.md` festhalten.
- **Regression:** Vor Release alle Gates erneut kurz durchlaufen.

## 8. Performance-Regeln (Kurz)

1. Materialien/Geometrien wiederverwenden, `InstancedMesh` für alles Wiederkehrende.
2. Statische Objekte pro Zelle zusammenführen, `matrixAutoUpdate = false`.
3. Eine Lichtquelle mit Schatten, kleine Schattenkarte (2048), Reichweite begrenzt.
4. Aktive Gegner/Animatoren begrenzen (z. B. ≤ 8 in Reichweite), außerhalb schlafen.
5. Texturen: KTX2/Basis, Atlas wo sinnvoll; GLB mit Meshopt.
6. Pixel-Ratio dynamisch senken, wenn FPS < Ziel (adaptive Qualität) und Qualitätsstufen in Einstellungen.
7. Keine Allokationen in Hot Paths (Vektoren wiederverwenden).

## 9. Definition of Done pro Aufgabe

- Funktioniert im Spiel (nicht nur im Test), ohne neue Konsolenfehler.
- Parameter ablesbar/einstellbar (Debug-GUI), keine Magic Numbers im Code.
- Daten statt Hardcode, ID vergeben, Save-relevant? → serialisiert + getestet.
- Performance-Budget nicht verletzt (Debug-Overlay prüfen).
- Doku/Lizenzliste aktualisiert, falls Assets betroffen.
