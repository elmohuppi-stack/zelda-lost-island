/**
 * Quest-Manager (BAU.md Phase 5): datengetrieben. Schritte sind Gespräche (`talk`) oder
 * Besiegen (`defeat`). Ein Gespräch mit dem Auftraggeber startet die Quest.
 */

export type QuestStep =
  | { type: 'talk'; target: string; text: string }
  | { type: 'defeat'; kind: string; count: number; text: string };

export interface QuestReward {
  items: Record<string, number>;
  flags: string[];
}

export interface QuestDef {
  id: string;
  title: string;
  /** Id des NPC, der die Quest vergibt. */
  giver: string;
  steps: QuestStep[];
  reward: QuestReward;
}

export type GameEvent =
  { type: 'talk'; target: string } | { type: 'defeat'; kind: string };

export interface QuestProgress {
  started: boolean;
  done: boolean;
  step: number;
  counter: number;
}

export interface QuestResult {
  /** Quest, die in diesem Ereignis abgeschlossen wurde, mit Belohnung. */
  completed: { id: string; title: string; reward: QuestReward }[];
  /** Quest, die gestartet wurde. */
  started: string[];
}

export class QuestManager {
  private readonly progress = new Map<string, QuestProgress>();
  readonly flags = new Set<string>();

  constructor(private readonly defs: readonly QuestDef[]) {
    for (const q of defs) {
      this.progress.set(q.id, { started: false, done: false, step: 0, counter: 0 });
    }
  }

  get quests(): readonly QuestDef[] {
    return this.defs;
  }

  state(id: string): QuestProgress | undefined {
    const p = this.progress.get(id);
    return p ? { ...p } : undefined;
  }

  /** Aktueller Schritt einer laufenden Quest, oder null. */
  currentStep(id: string): QuestStep | null {
    const def = this.defs.find((q) => q.id === id);
    const p = this.progress.get(id);
    if (!def || !p || !p.started || p.done) return null;
    return def.steps[p.step] ?? null;
  }

  /** Phase eines NPC für die Auswahl seiner Gespräche. */
  phaseFor(npcId: string): 'before' | 'during' | 'after' {
    let phase: 'before' | 'during' | 'after' = 'before';
    for (const def of this.defs) {
      if (def.giver !== npcId) continue;
      const p = this.progress.get(def.id);
      if (!p) continue;
      if (p.done) return 'after';
      if (p.started) phase = 'during';
    }
    return phase;
  }

  /** Verarbeitet ein Ereignis: startet Quests, zählt Fortschritt, vergibt Belohnungen. */
  handle(event: GameEvent): QuestResult {
    const result: QuestResult = { completed: [], started: [] };
    for (const def of this.defs) {
      const p = this.progress.get(def.id);
      if (!p || p.done) continue;

      if (event.type === 'talk' && !p.started && def.giver === event.target) {
        p.started = true;
        p.step = 0;
        p.counter = 0;
        result.started.push(def.id);
      }
      if (!p.started) continue;

      const step = def.steps[p.step];
      if (!step) continue;
      if (step.type === 'talk' && event.type === 'talk' && event.target === step.target) {
        this.advance(def, p, result);
      } else if (
        step.type === 'defeat' &&
        event.type === 'defeat' &&
        event.kind === step.kind
      ) {
        p.counter += 1;
        if (p.counter >= step.count) this.advance(def, p, result);
      }
    }
    return result;
  }

  private advance(def: QuestDef, p: QuestProgress, result: QuestResult): void {
    p.step += 1;
    p.counter = 0;
    if (p.step >= def.steps.length) {
      p.done = true;
      for (const f of def.reward.flags) this.flags.add(f);
      result.completed.push({ id: def.id, title: def.title, reward: def.reward });
    }
  }
}
