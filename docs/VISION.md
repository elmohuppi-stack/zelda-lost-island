# Vision – Legends of the Lost Island

> **Leitsatz:** Eine kleine Insel voller Abenteuer, Geheimnisse und Überraschungen.

*(Arbeitstitel. Basis: GDD v1.0, überarbeitet nach `REVIEW.md`.)*

## 1. Worum es geht

Ein stilisiertes 3D-Action-Adventure im Browser, inspiriert vom *Gefühl* von Zelda/Breath of the Wild: Du strandest nach einem Schiffsunglück auf einer Insel, erkundest sie frei, kämpfst, löst Rätsel in alten Tempeln und enthüllst, was mit der verschwundenen Zivilisation geschah.

**Kernschleife:**
`Entdecken → Erkunden → Rätsel lösen → Kämpfen → Belohnung → neue Bereiche`

## 2. Die fünf Säulen

1. **Entdeckungsfreude** – Hinter jedem Hügel könnte etwas liegen. Sichtbare Ziele wecken Neugier (Turm, Rauch, Lichtschein, Felsvorsprung mit Truhe).
2. **Spielerische Freiheit** – Der Spieler wählt den Weg. Nach der Startphase gibt es keinen Pflichtpfad außer dem Hauptziel.
3. **Einfache Bedienung** – Wenige Tasten, sofort verständlich. Kein Tutorial-Text-Wall.
4. **Sichtbarer Fortschritt** – Neue Gegenstände und Fähigkeiten öffnen neue Wege (Schlüssel, Fackel, später Kletterhandschuhe). Herzen und Ausdauer wachsen durch Funde, nicht durch Grinden.
5. **Lebendige Welt** – Tiere, Wind in den Gräsern, Wasser, Gegner mit Revier, NPCs, kleine Ereignisse.

## 3. Was dieses Spiel *sein soll*

- **Ein kleines, vollständiges Abenteuer** statt eines riesigen unfertigen Open-World-Projekts.
- **Spielgefühl vor Größe:** Laufen, Springen, Kamera und Schwertschlag müssen sich *gut* anfühlen. Wenn das nicht stimmt, rettet kein Content das Spiel.
- **Dicht statt weit:** Lieber 700 m voller Dinge als 1,2 km mit Leerlauf.
- **Ein erkennbarer Stil:** weiche Farben, klare Silhouetten, atmosphärischer Nebel, einheitliche Assets.
- **Sofort spielbar:** Link öffnen, klicken, spielen. Keine Installation, kein Konto.

## 4. Was es *nicht* sein soll (Nicht-Ziele v1.0)

Multiplayer, Online-Koop, Mobile/Touch, riesige prozedurale Welten, NPC-Tagesabläufe, große Dialogbäume, Voll-Physik, Wetter/Jahreszeiten, Schiffssteuerung, Crafting, Wirtschaft, XP-/Level-System, Klettern als Freiform-Mechanik, Lichträtsel, Hunderte Ausrüstungsgegenstände.

## 5. Zielspieler:in & Erlebnis

Gelegenheitsspieler:in mit Desktop-Browser, 20–90 Minuten pro Sitzung. Das Erlebnis in einem Satz: *„Ich bin gestrandet, laufe los, sehe etwas Interessantes in der Ferne – und eine halbe Stunde später habe ich einen Tempel geöffnet, den ich nicht erwartet habe."*

## 6. Welt (Zielbild v1.0)

Eine zusammenhängende Insel, **~700 × 700 m**, handgestaltet, mit prozedural verteilter Vegetation. Keine Ladebildschirme im Freien; Innenräume (Höhlen, Tempel) sind kurze, separate Szenen.

| Region | Charakter | Inhalt (v1.0) |
|---|---|---|
| Küste | Strand, Felsen, Wrack | Start, erste Truhe, Schwert |
| Wald | dichte Vegetation, Lichtungen | Waldkreaturen, Banditenlager, Höhle |
| Dorf (klein) | wenige Häuser | Händler, Questgeber |
| Gebirge | steile Wege, Wasserfall | Aussichtspunkte (ohne Freiklettern) |
| Ruinen / Tempel | alte Anlagen | Rätselbereiche (≥ 2), versteckte Kammern |
| Vulkan | dunkle Felsen, Lava | Festung, Endgegner |

Orte (v1.0-Ziel): 1 Start, 1 Dorf, 2 Banditenlager, 2 Höhlen, 2 Tempel, 1 Vulkanfestung, 3 Aussichtspunkte, ~10 Schätze. *(Das GDD-Vollziel – 3 Lager, 3 Höhlen, 5 Aussichtspunkte, 15–20 Schätze, große Ruine – bleibt für v1.x.)*

## 7. Spieler & Mechaniken (Kurzfassung)

- **Bewegung:** Gehen, Rennen (Ausdauer), Springen, Ausweichrolle, Schwimmen minimal.
- **Kampf:** Schwert (Kombo bis 3 Schläge), Block mit Schild, Ausweichrolle, Lock-On.
- **Gegner (3 Typen):** *Waldkreatur* (schnell, schwach), *Bandit* (Schwert, blockt), *Wächter* (langsam, stark, Boss-Muster). Zustandsautomat: Idle → Patrol → Detect → Chase → Attack → Recover → Return.
- **Rätsel:** Schalter, Druckplatten mit schiebbaren Kisten, Bewegungs-/Plattformrätsel.
- **Items:** Waffen, Schild, Heiltränke, Schlüsselgegenstände, Münzen. Einfaches Raster-Inventar.
- **Fortschritt:** Herzcontainer, Ausdauer-Upgrades, Schlüsselgegenstände.
- **Quests:** kurze Aufgabenketten mit 2–4 Schritten, knappe Dialoge.
- **Karte:** Inselumriss, Nebel, Aussichtspunkte decken Bereiche auf, Questmarker.
- **Speichern:** lokal, Autosave + manuell, ohne Konto.

## 8. Story (kompakt)

Vor langer Zeit nutzte eine Inselzivilisation eine mächtige Energiequelle, kontrolliert in mehreren Tempeln. Ein Ereignis zerstörte sie, die Tempel wurden versiegelt. Jahrhunderte später strandet der Spieler und findet nach und nach die Wahrheit.

1. **Gestrandet** – Strand, Schwert, erste Kreaturen.
2. **Das vergessene Dorf** – Hinweis auf die Ruinen.
3. **Die Tempel** – Rätsel, Schlüsselgegenstände.
4. **Die Wahrheit** – Enthüllung der Vergangenheit.
5. **Das Geheimnis der Insel** – Vulkan, Wächter, **eine Entscheidung**, zwei Epiloge.

## 9. Look & Feel

Weiche, farbenfrohe Low-Poly-Optik; leichter Toon-Look (abgestufte Beleuchtung, Outline optional); sanfter Nebel für Tiefe; warmes Sonnenlicht, schöne Himmels- und Wasserfarben; wenige, aber gezielte Schatten; Gras/Bäume im Wind. Audio: ruhige Musik, markante Soundeffekte für Kampf und Entdeckung.

## 10. Erfolgskriterien

| Stufe | Kriterium |
|---|---|
| **Gate A** (Spielgefühl) | Tester:innen laufen/springen freiwillig 5 Minuten herum, ohne dass es Aufgaben gibt. |
| **Gate B** (Optik/Performance) | Szene sieht nach eigenem Stil aus, 60 FPS auf Referenz-Hardware (siehe PLAN.md). |
| **MVP** | Start → Kampf → Truhe → Lager → Quest abschließen → speichern/laden, ohne Absturz, in ~15 Minuten. |
| **v1.0** | Hauptgeschichte durchspielbar, 3 Gegnertypen, ≥ 2 Rätselbereiche, 1 Boss, Inventar, Nebenquests, zuverlässiges Speichern, direkt im Browser spielbar. |

## 11. Risiken (Top 5)

1. **Umfang/Content** – größter Risikofaktor. Gegenmaßnahme: Scope-Stufen, harte Gates.
2. **Asset-Konsistenz** – ein Stil, CC0-Basis, Lizenzliste.
3. **Spielgefühl der Kamera/Kollision** – früh und gezielt bauen und testen.
4. **Performance im Browser** – Budgets von Anfang an, Messung in jeder Phase.
5. **Motivation bei Content-Arbeit** – kleine, abgeschlossene Meilensteine, spielbare Builds.
