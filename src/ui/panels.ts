import type { ItemDef, Stack } from '../game/inventory';

/** Kleine DOM-Helfer für die HUD-Elemente der Phase 5. */
function el(tag: string, className: string, parent?: HTMLElement): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  parent?.appendChild(node);
  return node;
}

/** Gesprächsfenster unten im Bild. */
export class DialogPanel {
  readonly root: HTMLElement;
  private readonly speaker: HTMLElement;
  private readonly text: HTMLElement;
  private readonly hint: HTMLElement;

  constructor() {
    this.root = el('div', 'panel dialog');
    this.root.hidden = true;
    this.speaker = el('div', 'dialog-speaker', this.root);
    this.text = el('div', 'dialog-text', this.root);
    this.hint = el('div', 'dialog-hint', this.root);
    document.body.appendChild(this.root);
  }

  show(speaker: string, line: string, hint: string): void {
    this.root.hidden = false;
    this.speaker.textContent = speaker;
    this.text.textContent = line;
    this.hint.textContent = hint;
  }

  hide(): void {
    this.root.hidden = true;
  }
}

/** Inventar als Raster. Wird mit I ein- und ausgeblendet. */
export class InventoryPanel {
  readonly root: HTMLElement;
  private readonly grid: HTMLElement;

  constructor(private readonly slots: number) {
    this.root = el('div', 'panel inventory');
    this.root.hidden = true;
    el('div', 'inventory-title', this.root).textContent = 'Inventar';
    this.grid = el('div', 'inventory-grid', this.root);
    el('div', 'inventory-hint', this.root).textContent =
      'F: Herztrank trinken · I: schließen';
    document.body.appendChild(this.root);
    for (let i = 0; i < slots; i++) el('div', 'inventory-slot', this.grid);
  }

  render(entries: readonly Stack[], defs: (id: string) => ItemDef | undefined): void {
    const cells = this.grid.children;
    for (let i = 0; i < this.slots; i++) {
      const cell = cells[i] as HTMLElement;
      const stack = entries[i];
      cell.textContent = stack
        ? `${defs(stack.id)?.name ?? stack.id}${stack.count > 1 ? ` ×${stack.count}` : ''}`
        : '';
      cell.classList.toggle('filled', Boolean(stack));
    }
  }
}

/** Questanzeige oben links. */
export class QuestTracker {
  readonly root: HTMLElement;
  private last = '';

  constructor() {
    this.root = el('div', 'panel quest-tracker');
    this.root.hidden = true;
    document.body.appendChild(this.root);
  }

  /** Setzt den Text, falls er sich geändert hat. Leerer Text blendet aus. */
  set(text: string): void {
    if (text === this.last) return;
    this.last = text;
    this.root.hidden = text === '';
    this.root.textContent = text;
  }
}
