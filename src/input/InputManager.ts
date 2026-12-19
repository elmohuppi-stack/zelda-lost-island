/** Momentaufnahme der Eingaben für genau einen Simulationsschritt. */
export interface MoveSnapshot {
  /** -1 links, +1 rechts (relativ zur Kamera). */
  moveX: number;
  /** -1 zurück, +1 vorwärts (relativ zur Kamera). */
  moveZ: number;
  run: boolean;
  jump: boolean;
  jumpHeld: boolean;
}

export interface InputHandlers {
  onLockChange(locked: boolean): void;
}

/** Tasten, deren Standardverhalten im Browser stört (Scrollen, Fokuswechsel). */
const PREVENT_DEFAULT_CODES = new Set([
  'Space',
  'Tab',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

/**
 * Tastatur über event.code (layoutunabhängig, BAU.md Abschnitt 4),
 * Maus-Blickrichtung über Pointer Lock.
 */
export class InputManager {
  private readonly keys = new Set<string>();
  private jumpQueued = false;
  private interactQueued = false;
  private attackQueued = false;
  private lookX = 0;
  private lookY = 0;
  locked = false;

  constructor(
    private readonly canvas: HTMLElement,
    private readonly handlers: InputHandlers,
  ) {}

  attach(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.reset);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  /** Liefert die Eingaben für einen Simulationsschritt. Der Sprung wird dabei verbraucht. */
  snapshot(): MoveSnapshot {
    const down = (code: string): boolean => this.keys.has(code);
    const moveZ =
      (down('KeyW') || down('ArrowUp') ? 1 : 0) -
      (down('KeyS') || down('ArrowDown') ? 1 : 0);
    const moveX =
      (down('KeyD') || down('ArrowRight') ? 1 : 0) -
      (down('KeyA') || down('ArrowLeft') ? 1 : 0);
    const jump = this.jumpQueued;
    this.jumpQueued = false;
    return {
      moveX,
      moveZ,
      run: down('ShiftLeft') || down('ShiftRight'),
      jump,
      jumpHeld: down('Space'),
    };
  }

  /** Ob E seit dem letzten Aufruf gedrückt wurde. Verbraucht die Eingabe. */
  consumeInteract(): boolean {
    const pressed = this.interactQueued;
    this.interactQueued = false;
    return pressed;
  }

  /** Ob der Schlag (linke Maustaste, nur mit Mauszeiger) seit dem letzten Aufruf kam. */
  consumeAttack(): boolean {
    const pressed = this.attackQueued;
    this.attackQueued = false;
    return pressed;
  }

  /** Blickbewegung seit dem letzten Aufruf (in Pixeln). */
  consumeLook(): { x: number; y: number } {
    const look = { x: this.lookX, y: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return look;
  }

  /** Verwirft gehaltene Tasten und Puffer, z. B. beim Pausieren. */
  readonly reset = (): void => {
    this.keys.clear();
    this.jumpQueued = false;
    this.interactQueued = false;
    this.attackQueued = false;
    this.lookX = 0;
    this.lookY = 0;
  };

  /** Fordert den Mauszeiger an. Schlägt das fehl, läuft das Spiel ohne Mausblick weiter. */
  requestLock(): void {
    if (this.locked) return;
    const result = this.canvas.requestPointerLock() as unknown as
      Promise<void> | undefined;
    result?.catch(() => undefined);
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (PREVENT_DEFAULT_CODES.has(event.code)) event.preventDefault();
    if (event.code === 'Space' && !event.repeat) this.jumpQueued = true;
    if (event.code === 'KeyE' && !event.repeat) this.interactQueued = true;
    this.keys.add(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private readonly onMouseMove = (event: MouseEvent): void => {
    if (!this.locked) return;
    this.lookX += event.movementX;
    this.lookY += event.movementY;
  };

  private readonly onMouseDown = (event: MouseEvent): void => {
    if (event.button === 0 && this.locked) this.attackQueued = true;
  };

  private readonly onContextMenu = (event: Event): void => {
    event.preventDefault();
  };

  private readonly onPointerLockChange = (): void => {
    this.locked = document.pointerLockElement === this.canvas;
    this.handlers.onLockChange(this.locked);
  };
}
