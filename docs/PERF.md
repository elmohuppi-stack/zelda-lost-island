# Performance-Messungen

Messpunkte nach BAU.md Abschnitt 7 und Budgets aus PLAN.md Abschnitt 3. Jede Phase ergänzt hier ihre Werte.

## Budgets (PLAN.md §3)

| Größe | Budget | Ziel |
|---|---|---|
| Draw Calls | ≤ 300 | |
| Sichtbare Dreiecke | ≤ 1,5 Mio. | |
| Dynamische Schattenlichter | 1 | |
| FPS | ≥ 30 (Referenz-Laptop, iGPU, 1080p) | 60 (Mittelklasse-GPU) |

## Stand Phase 3 (Schatten, Wasser, Vegetation, Welt-Daten)

**Messumgebung:** eingebauter Vorschaubrowser, Startblick am Spawn (0 / 40). Das ist **keine** Referenzhardware, die FPS-Werte sind nur ein Hinweis (vermutlich Software-Rendering).

| Messpunkt | Draw Calls | Dreiecke | Geometrien | Texturen | FPS (Vorschau) |
|---|---|---|---|---|---|
| Spawn, Schatten an | 19 | ~646.000 | 11 | 13 | 16–19 |

Die Draw Calls und Dreiecke enthalten den Schatten-Durchlauf (Schattenkarte 2048², ein Licht).

**Stand der Bauteile**
- Pflanzen: zwei `InstancedMesh` (Bäume ~1.800, Büsche ~4.000), also zwei Draw Calls.
- Gelände, Wasser, Blöcke: je ein Mesh, Blöcke einzeln.
- Schatten: ein Richtlicht, Schattenbereich 60 m × 60 m, der dem Spieler folgt.

## Offen

- **Schattenkosten isoliert messen:** Mit und ohne `castShadow` FPS und Draw Calls vergleichen (Referenzlaptop, feste Kamerafahrt). Die Vorschau reicht dafür nicht.
- **Gate B auf Referenzhardware:** ≥ 30 FPS auf iGPU bei 1080p. Noch nicht gemessen.
- **Wind-Schatten:** Die Schattenkarte der Bäume nutzt das Standardmaterial, also ohne Wind. Unkritisch, aber nicht identisch mit dem sichtbaren Baum.
