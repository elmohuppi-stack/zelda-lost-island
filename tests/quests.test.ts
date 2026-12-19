import { describe, expect, it } from 'vitest';
import { QuestManager, type QuestDef } from '../src/quests/quests';

const QUEST: QuestDef = {
  id: 'q_critters',
  title: 'Die Waldkreaturen',
  giver: 'npc_sailor',
  steps: [
    { type: 'talk', target: 'npc_sailor', text: 'Sprich mit dem Seemann' },
    {
      type: 'defeat',
      kind: 'forest_critter',
      count: 2,
      text: 'Besiege zwei Waldkreaturen',
    },
    { type: 'talk', target: 'npc_sailor', text: 'Kehre zum Seemann zurück' },
  ],
  reward: { items: { potion: 2 }, flags: ['forest_cleared'] },
};

describe('QuestManager', () => {
  it('startet die Quest im Gespräch mit dem Auftraggeber', () => {
    const q = new QuestManager([QUEST]);
    expect(q.phaseFor('npc_sailor')).toBe('before');
    const res = q.handle({ type: 'talk', target: 'npc_sailor' });
    expect(res.started).toEqual(['q_critters']);
    expect(q.currentStep('q_critters')?.type).toBe('defeat');
    expect(q.phaseFor('npc_sailor')).toBe('during');
  });

  it('zählt Besiegte bis zur Anzahl, andere Arten zählen nicht', () => {
    const q = new QuestManager([QUEST]);
    q.handle({ type: 'talk', target: 'npc_sailor' });
    q.handle({ type: 'defeat', kind: 'bandit' });
    q.handle({ type: 'defeat', kind: 'forest_critter' });
    expect(q.currentStep('q_critters')?.type).toBe('defeat');
    q.handle({ type: 'defeat', kind: 'forest_critter' });
    expect(q.currentStep('q_critters')?.type).toBe('talk');
  });

  it('schließt mit Belohnung und Flag ab, danach spricht der NPC anders', () => {
    const q = new QuestManager([QUEST]);
    q.handle({ type: 'talk', target: 'npc_sailor' });
    q.handle({ type: 'defeat', kind: 'forest_critter' });
    q.handle({ type: 'defeat', kind: 'forest_critter' });
    const res = q.handle({ type: 'talk', target: 'npc_sailor' });
    expect(res.completed.map((c) => c.id)).toEqual(['q_critters']);
    expect(res.completed[0].reward.items).toEqual({ potion: 2 });
    expect(q.flags.has('forest_cleared')).toBe(true);
    expect(q.phaseFor('npc_sailor')).toBe('after');
    expect(q.handle({ type: 'talk', target: 'npc_sailor' }).started).toEqual([]);
  });

  it('ignoriert Gespräche mit anderen NPCs', () => {
    const q = new QuestManager([QUEST]);
    const res = q.handle({ type: 'talk', target: 'npc_other' });
    expect(res.started).toEqual([]);
    expect(q.state('q_critters')?.started).toBe(false);
  });
});
