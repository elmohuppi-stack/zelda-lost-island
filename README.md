# Legends of the Lost Island

Ein stilisiertes 3D-Action-Adventure im Browser (Arbeitstitel) – du strandest auf einer geheimnisvollen Insel, erkundest sie frei, kämpfst, löst Rätsel in alten Tempeln und deckst das Schicksal einer verschwundenen Zivilisation auf. Inspiriert vom Spielgefühl von Zelda/Breath of the Wild, mit eigenem Stil und eigenen Inhalten.

> **Leitsatz:** Eine kleine Insel voller Abenteuer, Geheimnisse und Überraschungen.

**Status:** Phase 2 (Spielgefühl) größtenteils umgesetzt: Kollision mit Blöcken, Stufen bis 0,4 m, Coyote-Time, Sprungpuffer, verkürzter Sprung, Ausdauer, Animationszustände, Interaktion mit E, Kamera-Wandkollision, Nahclip-Ausblendung der Figur, Figur (Quaternius, CC0) mit UAL1-Animationen. Offen für Phase 2: Gate A mit 3–5 externen Testern. **Phase 3 (Welt-Slice) in Arbeit:** Himmelsverlauf, Toon-Licht, Wasser mit Küstenschaum, Vegetation (rund 1.800 Bäume, 4.000 Büsche), Schatten, Gelände-Körnung und der `world.json`-Loader sind drin. Das Gelände entsteht weiterhin prozedural aus dem Seed in `world.json`; die PNG-Heightmap und echte Splatmap fehlen noch. Messungen: [docs/PERF.md](docs/PERF.md).

**Phase 4 (Kampf) in Arbeit:** Schwertschlag (linke Maustaste) mit Trefferfenster und Hit-Stop, Schild (rechte Maustaste gehalten, fängt Angriffe von vorn ab), Ausweichrolle (Strg), Zielsperre (Q), zwei Gegnerarten (Waldkreatur, Bandit) mit Zustandsmaschine, Herzen und Tod am Strand. Die Regeln sind getestet; das Zusammenspiel mit Maus und Pointer Lock ist im Spiel noch nicht geprüft.

## Eckdaten

| | |
|---|---|
| Genre | 3D Action-Adventure, Third Person, Singleplayer |
| Plattform | Desktop-Browser (WebGL 2), keine Installation |
| Tech | TypeScript, Vite, Three.js, GLB-Assets |
| Speichern | Lokal (IndexedDB), ohne Konto |
| Stil | Stylized Low-Poly, farbenfroh, weich, märchenhaft |

## Dokumente

| Dokument | Inhalt |
|---|---|
| [docs/VISION.md](docs/VISION.md) | Spielidee, Säulen, Welt, Mechaniken, Story, Erfolgskriterien |
| [docs/REVIEW.md](docs/REVIEW.md) | Kritische Prüfung des ursprünglichen GDD: Probleme, Empfehlungen, offene Entscheidungen |
| [docs/PLAN.md](docs/PLAN.md) | Scope-Stufen, 11 Phasen mit Aufwand, 4 Gates, Risiken, Kürzungsreihenfolge |
| [docs/BAU.md](docs/BAU.md) | Architekturentscheidungen, Projektstruktur, Game Loop, Datenformate, Bauschritte pro Phase, Tests, Performance |

Empfohlene Lesereihenfolge: **REVIEW → VISION → PLAN → BAU**.

## Die wichtigsten Ergebnisse der Prüfung

1. **Umfang:** Das GDD-Ziel (3–5 h, 35 Orte, 6 Regionen) ist für ein Einzelprojekt zu groß. → Stufen: **MVP (~15 min)**, **v1.0 (1–1,5 h)**, **v1.x (3–5 h)**.
2. **Phasenplan:** Das GDD enthielt zwei widersprüchliche Phasenlisten ohne Aufwand oder Abnahme. → Eine Liste, 11 Phasen, Gates A–D.
3. **Fehlende Pipeline:** Wie die „handgestaltete" Insel entsteht, war offen. → Heightmap + Splatmap + `world.json` mit stabilen IDs.
4. **Assets:** KI-Modelle liefern keine einheitlichen, animierten Figuren. → Eine CC0-Pack-Familie als Basis.
5. **Fortschritt:** XP/Level widerspricht dem Zelda-Prinzip. → Herzen, Ausdauer, Schlüsselgegenstände.
6. **Browser-Fallen:** Pointer-Lock/Esc, Rechtsklick, Tab, Fokusverlust – im Plan berücksichtigt.
7. **Spielgefühl** zuerst: Greybox → Gate A (Tester) → erst dann Welt und Content.

Die Entscheidungen E1–E7 (Spielzeit 1–1,5 h, Insel ~700 m, Zelda-Fortschritt ohne XP, eine CC0-Asset-Familie, Gamepad als Stretch, Klettern erst v1.x, Lichträtsel erst v1.x) sind **getroffen**, siehe [REVIEW.md](docs/REVIEW.md). Offen vor Phase 2: konkrete Asset-Familie und Titel.

## Phasen im Überblick

| # | Phase | Gate |
|---|---|---|
| 0 | Setup & Pipeline | |
| 1 | Greybox-Bewegung ✅ | |
| 2 | Spielgefühl (Figur eingebaut) | **A** |
| 3 | Welt-Slice (in Arbeit) | **B** |
| 4 | Kampf & Gegner (in Arbeit) | |
| 5 | Systeme (Inventar, Quests, HUD) | |
| 6 | Mission, Save & Menüs → **MVP** | **C** |
| 7 | Weltausbau | |
| 8 | Rätsel, Höhlen & Tempel | |
| 9 | Story, Bosse, Nebenquests | |
| 10 | Politur & Release → **v1.0** | **D** |

## Geplante Steuerung

| Taste | Funktion |
|---|---|
| W A S D | Bewegen |
| Maus | Kamera |
| Shift | Rennen |
| Leertaste | Springen |
| E | Interagieren |
| Linke Maustaste | Angriff |
| Rechte Maustaste | Blocken |
| Q | Lock-On *(neu)* |
| Strg | Ausweichrolle *(neu)* |
| Tab | Inventar |
| M | Karte |
| Esc | Menü |

## Entwicklung (ab Phase 0)

Voraussetzungen: Node.js ≥ 20, aktueller Browser mit WebGL 2.

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

Im Browser auf http://localhost:5173 öffnen, klicken zum Starten. F3 blendet Debug-Werte ein.

## Lizenzen & Rechtliches

- Alle Fremd-Assets mit Quelle und Lizenz in `ASSET_LICENSES.md` (wird in Phase 0 angelegt).
- Nur Assets mit klarer Lizenz (bevorzugt CC0) verwenden.
- Keine Namen, Symbole, Sounds oder Assets aus Nintendo-Spielen. Zelda ist Inspiration, nicht Vorlage.
- Spieltitel vor Veröffentlichung auf Namensüberschneidungen prüfen.
