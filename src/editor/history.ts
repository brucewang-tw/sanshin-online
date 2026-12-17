import type { Score } from "../model/types";

/** 以整份譜的快照做復原。上限 100 步。 */
export class History {
  private past: Score[] = [];
  private future: Score[] = [];

  constructor(private current: Score) {}

  get value(): Score {
    return this.current;
  }

  commit(next: Score): void {
    this.past.push(this.current);
    if (this.past.length > 100) this.past.shift();
    this.current = next;
    this.future = [];
  }

  undo(): Score {
    const prev = this.past.pop();
    if (!prev) return this.current;
    this.future.push(this.current);
    this.current = prev;
    return this.current;
  }

  redo(): Score {
    const next = this.future.pop();
    if (!next) return this.current;
    this.past.push(this.current);
    this.current = next;
    return this.current;
  }

  canUndo(): boolean {
    return this.past.length > 0;
  }

  canRedo(): boolean {
    return this.future.length > 0;
  }

  reset(score: Score): void {
    this.current = score;
    this.past = [];
    this.future = [];
  }
}
