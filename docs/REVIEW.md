# Kritische Prüfung des Game Design Documents v1.0

Prüfgegenstand: *Legends of the Lost Island – GDD v1.0*
Gesamturteil: **Das GDD ist als Vision gut und in der Selbstbeschränkung (Kap. 11, 15) vernünftig. Als Bauplan ist es zu groß, an mehreren Stellen widersprüchlich und lässt die riskantesten Punkte offen.** Die Empfehlungen unten sind in `VISION.md`, `PLAN.md` und `BAU.md` bereits eingearbeitet. Wo ich vom GDD abweiche, steht es hier mit Begründung. Die Punkte mit **[ENTSCHEIDUNG]** sind deine Wahl.

---

## 1. Was gut ist (beibehalten)

- **Spielgefühl vor Weltgröße** (Kap. 15). Das ist die richtige Priorität.
- **Handgestaltete Insel + prozedurale Dekoration** (2.5). Beste Kosten/Nutzen-Lösung.
- **Eigene kinematische Bewegung statt Voll-Physik** (3.3, 7.6) und **Desktop only** (10).
- **Ausschlussliste** (Kap. 11) und das klare **MVP-Fertigkriterium** (8.3).
- **TypeScript, Vite, Three.js, GLB, lokale Saves** – solider, nicht überladener Stack.

---

## 2. Kritische Probleme (nach Schwere)

### 🔴 K1 – Der Umfang passt nicht zu einem Einzelprojekt
Die „erste vollständige Version" enthält: 6 Regionen, ~35 handgebaute Orte (3 Banditenlager, 3 Höhlen, 2 Tempel, 1 Ruine, 1 Vulkanfestung, 5 Aussichtspunkte, 15–20 Schätze), 13 Animationen, 3 Gegnertypen, Boss, 4 Rätselarten, Quests, XP/Level/Fähigkeiten, Inventar mit 6 Kategorien, Händler, Karte mit Nebel, Klettern, Schwimmen, Musik – und **3–5 Stunden Spielzeit**.
3–5 Stunden *Qualitätsinhalt* sind ein Vielfaches des Aufwands, den die Engine kostet. Der Engpass ist nie der Code, sondern **Content, Balancing und Politur**.
**Empfehlung:** Zwei Stufen. *MVP/Vertical Slice* (klein, in sich geschlossen) und *v1.0 „Kern"* mit realistischer Spielzeit von **1–1,5 h**. Die 3–5 h bleiben Ziel für v1.x (siehe PLAN.md, Scope-Stufen).

### 🔴 K2 – Das MVP ist selbst schon zu groß und in sich widersprüchlich
- 8.1 nennt **einen** Gegner mit KI, 8.2 verlangt aber Waldkreatur **und** einen Banditenführer (= Mittelgegner mit Blocken und mehreren Angriffen).
- 8.2 enthält einen **NPC/Questgeber** nicht, 8.1 nennt aber eine Quest. Wer vergibt sie? („Alte Karte" findet man nur, die Quest hat keinen Anfang.)
- MVP enthält Höhle, Banditenlager, Ruine, Wasser, Truhe, Inventar, Quest, Save, Menüs – das ist faktisch ein halbes v1.0.
- Das MVP soll „die wichtigste Phase" sein, bekommt aber in der Phasentabelle keine eigenen Meilensteine.
**Empfehlung:** MVP definieren als **Vertical Slice** mit hartem Inhalt: 1 Strand, 1 Waldstück, 1 Lager, 1 Höhle (nur Eingang + kleiner Innenraum), 2 Gegnertypen (Waldkreatur, Banditenführer als Mini-Boss), 1 NPC, 1 Truhe, 1 Quest, Save/Load. Alles andere ist Phase 7+.

### 🔴 K3 – Zwei widersprüchliche Phasenplanungen
Die Tabelle in Kap. 9 hat **10 Phasen**, die Detailbeschreibung nur **8** mit anderer Reihenfolge und anderem Inhalt (z. B. Tabelle: „UI und Speicherung" = Phase 7; Text: Phase 7 = „Ausbau der Insel"). Phase 1 und 2 überschneiden sich (Bewegung/Sprung steckt in beiden). Es gibt **keine Zeitschätzung**, **keine Abnahmekriterien**, **keinen Go/No-Go-Punkt**.
**Empfehlung:** Eine einzige Phasenliste (PLAN.md) mit Aufwandsschätzung, Abnahmekriterien und drei **Gates**, an denen entschieden wird, ob weitergebaut, nachjustiert oder gestoppt wird.

### 🟠 H1 – Die Content-Pipeline für die Welt fehlt
„Handgestaltete Insel" – aber womit? Das GDD sagt nicht, wie Gelände entsteht (Heightmap? Blender-Mesh? Eigener Editor?), wie Wege/Materialien gemalt werden und wie Objekte in `world.json` kommen. Ohne diese Entscheidung ist Phase 3 nicht schätzbar. Das ist die größte *unbeantwortete* technische Frage.
**Empfehlung:** Gelände = **Heightmap (16-Bit-PNG) + Splatmap (Materialien) + `world.json` mit Platzierungen**. Heightmap zunächst per Skript (Rauschen + Inselmaske + definierte „Stempel" für Hügel/Plateaus/Wege), später von Hand nachbearbeitet. Dazu ein kleiner **In-Game-Debug-Editor** (Objekt platzieren, ID vergeben, nach JSON exportieren). Details in BAU.md.

### 🟠 H2 – Assetstrategie ist das größte Qualitätsrisiko
„Meshy oder andere KI-Werkzeuge" widerspricht dem eigenen Satz „einheitliche visuelle Sprache". KI-generierte Modelle haben uneinheitliche Topologie, Maßstäbe und Stile, und **animierte, korrekt geriggte Figuren** (13 Animationen, Schwert, Blocken) liefern sie praktisch nicht verlässlich. Dazu Lizenzfragen (Meshy je nach Tarif, Mixamo-Bedingungen).
**Empfehlung:** **Kuratierte CC0-Packs** (Quaternius, KayKit, Kenney) als Basis – gleicher Stil, bereits geriggt/animiert, Lizenz klar. KI-Generierung nur für einzelne Props, die danach in Blender normalisiert werden. Eine Datei `ASSET_LICENSES.md` führen. **[ENTSCHEIDUNG]** Stilrichtung festlegen (z. B. KayKit-Low-Poly), *bevor* Phase 2 beginnt – die Figur bestimmt den Stil der ganzen Welt.

### 🟠 H3 – Zu viele Fortschrittssysteme, die sich widersprechen
Designprinzip 4 sagt: Fortschritt durch **neue Ausrüstung und Fähigkeiten, die neue Wege öffnen** (Zelda-Prinzip). Kap. 4.5 setzt dagegen auf **XP, Level und Stat-Verbesserungen** (RPG-Prinzip). Dazu Ressourcen (Holz, Erz, Kristalle) **ohne Crafting** (Crafting steht in Kap. 11 auf der Ausschlussliste) – sie hätten keinen Zweck – und Händler/Münzen (Wirtschaft).
**Empfehlung [ENTSCHEIDUNG]:** XP/Level streichen. Stattdessen: **Herzcontainer und Ausdauer-Upgrades** aus Schätzen/Rätseln/Bossen, **Schlüsselgegenstände schalten Wege frei** (z. B. Kletterhandschuhe, Schlüssel, Fackel). Ressourcen streichen, Münzen behalten (Händler verkauft Tränke). Das spart Balancing und passt zum Entdeckungs-Kernprinzip.

### 🟠 H4 – Browser-Eingabe: mehrere Punkte nicht bedacht
- **Pointer Lock**: `Esc` gibt die Maus *automatisch* frei und wird vom Browser abgefangen. Das Pausenmenü muss auf `pointerlockchange` reagieren, nicht auf die Taste. Einstieg nur per Klick möglich.
- **Rechte Maustaste** = Kontextmenü → `contextmenu` unterdrücken.
- **Tab** wechselt den Fokus → `preventDefault`, Fokus-Management in Menüs.
- Fenster-/Tabwechsel: Delta-Zeit klemmen (z. B. max. 0,1 s), Spiel pausieren bei `visibilitychange`.
- Browser-Tastenkürzel (Strg+W/…) bei Shift/Strg-Kombos beachten; Bindings konfigurierbar halten.
- Tastaturlayout: `event.code` statt `event.key` (QWERTZ/AZERTY).
- Die Steuerungstabelle enthält **keine Tasten** für Ausweichsprung und „besondere Fähigkeit" (4.2). Es fehlt **Lock-On/Zielerfassung**, das für Zelda-Kampf essenziell ist.
**Empfehlung:** Lock-On (Q oder Mausrad-Klick) und Ausweichrolle (Strg/Alt) ergänzen; **Gamepad (Gamepad API)** als Stretch-Ziel – bei diesem Genre ist es der Normalfall und kostet wenig, wenn Eingaben von Anfang an über eine Aktions-Abstraktion laufen.

### 🟠 H5 – Kollision: „eigene Logik" unterschätzt
Die Aussage „einfache kinematische Bewegung reicht" stimmt für Gelände (Heightmap), aber nicht für: Kapsel gegen Gebäude/Felsen/Ruinen, Treppen/Stufen, Plattformen, Klettern, Kamerakollision, Sichtlinien der KI, schiebbare Rätselobjekte. Das GDD verteilt Kollision auf Player/Combat/World ohne eigenes Modul.
**Empfehlung:** Eigenes `collision/`-Modul: analytische Heightmap-Abfrage + einfache Primitive (Box/Zylinder/Kapsel) für Statik in einem räumlichen Hash-Grid; Raycasts/Sphere-Casts für Kamera und KI. Falls Meshes nötig werden: **three-mesh-bvh** (leicht, ohne WASM) vor Rapier. Rapier erst, wenn bewegliche physikalische Objekte nötig sind. Als Entscheidung dokumentiert (BAU.md, ADR-03).

### 🟡 M1 – Game Loop zu naiv
Das GDD lässt den festen Zeitschritt „optional". Für reproduzierbares Spielgefühl (Sprunghöhe, Kampf-Timing, Hitboxen) sollte er **Pflicht** sein: Simulation mit festem Schritt (60 Hz), Rendering interpoliert. Außerdem fehlt „Eingabe puffern" (Jump-Buffer, Coyote-Time, Angriffs-Buffer) – das sind die Details, die „sich gut anfühlen" ausmachen.

### 🟡 M2 – „Keine Levelwechsel", aber Innenräume
Höhlen, Tempel und Festung brauchen Innenräume. Sie im offenen Gelände einzubetten ist aufwendig (Beleuchtung, Okklusion, Kamera). **Empfehlung:** Innenräume als **separate kleine Szenen**, die beim Betreten geladen werden (kurzer Überblendeffekt). Das widerspricht nicht dem Open-World-Gefühl und vereinfacht Beleuchtung, Kamera und Performance erheblich.

### 🟡 M3 – Chunk-System überdimensioniert
144 Chunks à 100 m mit Streaming und mehreren Detailstufen ist für ein Browserspiel mit ~1 km² viel Infrastruktur. Ein **einzelner Terrain-Mesh** (oder 4×4 Kacheln mit Culling) plus **instanzierte Vegetation pro Zelle** genügt für 60 FPS, wenn Sichtweite und Draw-Calls budgetiert sind. Streaming nur, wenn Messungen es verlangen (Phase 10).
Ebenso: **1,2 × 1,2 km** bei Laufgeschwindigkeit ≈ 6 m/s sind ~3,5 min Durchquerung – bei 35 Orten und begrenztem Content wird die Welt *leer*. **[ENTSCHEIDUNG]** Empfehlung: Inselgröße **~700 × 700 m** (dichter, schneller erkundbar). BotW-Gefühl entsteht durch Dichte und Sichtlinien, nicht durch Fläche.

### 🟡 M4 – Persistenz braucht stabile IDs
Gespeichert werden „geöffnete Truhen, besiegte Gegner, entdeckte Orte". Das funktioniert nur, wenn **jedes persistente Weltobjekt eine stabile ID** in den Daten hat und sich Datenformate nicht unbemerkt ändern. Fehlt im GDD. **Empfehlung:** Weltobjekte mit ID in `world.json`, Spielstand mit `schemaVersion` + Migrationsfunktionen, **IndexedDB von Anfang an** (kleine Wrapper-Lib), Export/Import als JSON-Datei für Backup. LocalStorage ist synchron und auf ~5 MB begrenzt.

### 🟡 M5 – Rätselsystem: „Objekte auf Platten legen" widerspricht „keine Physik"
Tragbare/schiebbare Objekte brauchen Interaktion mit Kollision. Das geht ohne Physik-Engine (Kisten auf Raster schieben, tragen und ablegen), muss aber als Mechanik definiert werden. **Lichträtsel** (Spiegel/Strahlen) sind eine eigene Mechanik (Raycasts, Rotation, Sichtbarkeit) und gehören nach v1.x, nicht in v1.0. **Empfehlung:** v1.0 = Schalter, Druckplatten + schiebbare Kisten, Bewegungsrätsel. Licht = später.

### 🟡 M6 – Klettern und Schwimmen sind Zusatzsysteme mit eigenen Animationen, Kamera und Kollision
Beides steht in 3.1/3.4 als Teil des Spielers, in Kap. 13 aber als Erweiterung – widersprüchlich. **Empfehlung:** **Schwimmen v1.0 minimal** (Wasser flach = Waten; tiefes Wasser = Respawn am Ufer, Inselgrenze), **Klettern erst v1.x** – bis dahin Vertikalität über Wege, Rampen, Leitern und Sprünge lösen. Klettern kann später als Schlüsselfähigkeit nachgereicht werden und schaltet dann Wege frei.

### 🟡 M7 – Fehlende Bausteine im Plan
Nicht oder zu spät erwähnt: **Audio** (erst in letzter Phase – Sound macht >30 % des Spielgefühls aus, mind. Schwertschwung, Treffer, Schritte, Musik früh einplanen), **Ladebildschirm/Asset-Budget** (Download-Größe), **Debug-/Tuning-Werkzeuge** (Konsole, Fly-Cam, Parameter-GUI), **Performance-Budgets** (Draw Calls, Dreiecke), **Hosting/Deployment** (statisch, z. B. GitHub Pages/Netlify/itch.io), **Tests** für reine Logik (Quests, Inventar, Save), **Dialog-/Texteingabe**, **Lokalisierung** (Deutsch/Englisch von Anfang an als String-Tabellen), **Barrierefreiheit** (Tasten umbelegbar, Textgröße).

### 🟢 N1 – Kleinere Punkte
- **Rechtliches:** „Zelda-ähnlich" bleibt eine Inspiration. Keine Nutzung von Namen, Symbolen (Triforce o. ä.), Sounds oder Assets aus Nintendo-Spielen. Titel prüfen (Namensähnlichkeit zu bestehenden Spielen/Marken).
- **Ende mit „Entscheidung, die das Schicksal der Insel beeinflusst"** ⇒ Verzweigung. v1.0: eine Entscheidung, zwei kurze Epilog-Texte, keine weitere Verzweigung.
- **Weltveränderung durch Spieleraktionen** (DoD, Kap. 14) ist nirgends als System beschrieben. Einfach lösen: Weltzustand als Flags (`camp_cleared`, `bridge_repaired`), Objekte schalten Sichtbarkeit anhand von Flags um.
- **Mehrere Speicherstände** vs. MVP „Spielerposition und Fortschritt": MVP = 1 Slot + Autosave, 3 Slots später.
- **FPS-Ziel** (60/30) ist ohne Referenz-Hardware nicht prüfbar: konkret festlegen (z. B. *integrierte Intel-Iris/Apple-M1-GPU, 1080p, 30 FPS Minimum*).
- **Browser-Support:** aktuelles Chrome, Edge, Firefox, Safari mit WebGL 2 – WebGPU nicht nötig.
- **Stamina** ist im HUD, aber nirgends spezifiziert (was verbraucht sie? Rennen, Blocken, Ausweichen?).
- Dialogtexte sind deutsch geplant, das GDD spricht von „Questkette" – Textmenge für Nebenquests nicht unterschätzen.

---

## 3. Entscheidungen (getroffen am 2026-12-18: alle Empfehlungen übernommen)

Status: **E1–E7 sind entschieden** und gelten verbindlich für VISION, PLAN und BAU. Änderungen nur bewusst und mit Eintrag hier.

| # | Frage | Entscheidung |
|---|---|---|
| E1 | Spielzeit für v1.0 | 1–1,5 h (3–5 h = v1.x) |
| E2 | Inselgröße | ~700 × 700 m statt 1,2 km |
| E3 | Fortschritt | Zelda-Prinzip (Herzen/Fähigkeiten/Schlüsselgegenstände), kein XP/Level |
| E4 | Art-Stil / Asset-Quelle | Eine CC0-Pack-Familie (z. B. KayKit/Quaternius), KI nur für einzelne Props |
| E5 | Gamepad-Unterstützung | als Stretch nach MVP, Eingabe-Abstraktion sofort |
| E6 | Klettern in v1.0 | Nein (v1.x), Schwimmen minimal |
| E7 | Lichträtsel | v1.x |

Noch offen (kein Blocker, vor Phase 2 klären): konkrete Asset-Familie innerhalb von E4 (KayKit, Quaternius oder Kenney) und der endgültige Spieltitel.
