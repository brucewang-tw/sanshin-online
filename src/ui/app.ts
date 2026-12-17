import { attacksOf, buildTimeline, cellAtBeat, soundingAt } from "../audio/timeline";
import { KarplusStrongSource } from "../audio/KarplusStrongSource";
import { Player } from "../audio/player";
import { parseJianpu } from "../convert/jianpu";
import { parseMusicXml } from "../convert/musicxml";
import { notesToScore } from "../convert/toScore";
import type { ConvertIssue } from "../convert/types";
import {
  addColumn,
  advance,
  clearSlot,
  deleteCellAt,
  deleteColumn,
  duplicateScore,
  inputPosition,
  inputRest,
  insertCell,
  replaceEventPosition,
  setJump,
  setMark,
  setArticulation,
  type Locator,
} from "../editor/edit";
import { History } from "../editor/history";
import { activeFromEvent, renderFretboard } from "../fretboard/fretboardSvg";
import {
  MAX_IMPORT_BYTES,
  createScore,
  exportFilename,
  newId,
  parseScoreJson,
  scoreShaku,
  serializeScore,
  withUniqueId,
} from "../model/score";
import type { PositionCode, Score, Shaku } from "../model/types";
import {
  createFollow,
  followScore,
  judgePitch,
  micBlockedReason,
  statusLabel,
  stepFollow,
  FOLLOW_WINDOW_MS,
  type FollowProgress,
  type JudgeResult,
  type PitchFrame,
} from "../pitch/judge";
import { startMicrophone, type MicHandle } from "../pitch/mic";
import { renderScore } from "../render/scoreSvg";
import { builtinScores } from "../samples/builtin";
import { deleteScore, existingIds, getScore, listScores, putScore } from "../storage/db";
import { loadSettings, saveSettings, type Settings } from "../storage/settings";
import {
  BASE_PITCH_OPTIONS,
  KEY_TO_POSITION,
  POSITION_GROUPS,
  POSITION_LABEL,
  choicesForRelative,
  eventLabel,
  eventRelative,
  openStringPitches,
  parseScientificPitch,
  placementOf,
  tuningLabel,
} from "../theory/pitch";
import { button, el, field } from "./dom";

type Route = "library" | "editor" | "play" | "convert" | "pitch" | "settings" | "about";

const ROUTES: Route[] = ["library", "editor", "play", "convert", "pitch", "settings", "about"];
const ROUTE_LABEL: Record<Route, string> = {
  library: "曲目",
  editor: "編輯",
  play: "播放",
  convert: "轉譜",
  pitch: "音準",
  settings: "設定",
  about: "說明",
};

export function startApp(root: HTMLElement): void {
  const app = new App(root);
  void app.start();
}

class App {
  private route: Route = "library";
  private history: History | null = null;
  private selection: Locator = { col: 0, cell: 0, slot: "main" };
  private settings: Settings = loadSettings();
  private source = new KarplusStrongSource();
  private audio: AudioContext | null = null;
  private player: Player | null = null;
  private speed = 1;
  private loopStart: number | null = null;
  private loopEnd: number | null = null;
  private saveTimer = 0;
  private frame = 0;
  private halfMode = false;
  private octaveMode = false;
  private articulation: "kake" | "uchi" | null = null;
  private chordMode = false;
  private showFingering = true;
  private jianpuText = "1=C 4/4\n1 1 5 5 | 6 6 5 - | 4 4 3 3 | 2 2 1 - |\n";
  private musicxml = "";
  private musicxmlName = "";
  private partIndex = 0;
  private voice: string | null = null;
  private parts: { id: string; name: string }[] = [];
  private voices: string[] = [];
  private transpose = 0;
  private autoOctave = false;
  private preview: Score | null = null;
  private issues: ConvertIssue[] = [];
  private mic: MicHandle | null = null;
  private follow: FollowProgress = createFollow();
  private pitchMode: "tuner" | "follow" = "tuner";
  private tunerTarget: number | null = null;
  private followTimer = 0;
  private lastFretKey = "";
  private confirmResolve: ((value: boolean) => void) | null = null;
  private view!: HTMLElement;
  private statusNode!: HTMLElement;

  constructor(private readonly root: HTMLElement) {}

  async start(): Promise<void> {
    this.showFingering = this.settings.showFingering;
    this.renderShell();
    this.route = this.routeFromHash();
    window.addEventListener("hashchange", () => {
      const next = this.routeFromHash();
      if (this.route === "pitch" && next !== "pitch") this.stopMic();
      if (this.route === "play" && next !== "play") this.stopAnimation();
      this.route = next;
      this.renderView();
    });
    document.addEventListener("keydown", (event) => this.onKey(event));
    this.installTestHook();
    this.renderView();
  }

  private routeFromHash(): Route {
    const name = location.hash.replace(/^#\/?/, "");
    return ROUTES.includes(name as Route) ? (name as Route) : "library";
  }

  private go(route: Route): void {
    const hash = route === "library" ? "#/" : `#/${route}`;
    if (location.hash !== hash) location.hash = hash;
    else this.renderView();
  }

  private renderShell(): void {
    this.root.replaceChildren();
    const nav = el("nav", { class: "nav" });
    for (const route of ROUTES) {
      nav.append(button(ROUTE_LABEL[route], { "data-nav": route, class: "nav-btn" }, () => this.go(route)));
    }
    this.statusNode = el("p", { id: "save-status", class: "save-status" }, ["譜存在這台瀏覽器"]);
    const header = el("header", { class: "topbar" }, [
      el("div", { class: "brand" }, [
        el("p", { class: "eyebrow" }, ["沖繩三線"]),
        el("h1", {}, ["工工四"]),
      ]),
      nav,
      this.statusNode,
    ]);
    this.view = el("main", { id: "view", class: "view" });
    const modal = el("div", { id: "modal", class: "modal", hidden: "hidden" }, [
      el("div", { class: "modal-card" }, [
        el("p", { id: "modal-text" }, [""]),
        el("div", { class: "row-actions" }, [
          button("取消", { id: "confirm-cancel" }, () => this.finishConfirm(false)),
          button("確定", { id: "confirm-ok", class: "btn warn" }, () => this.finishConfirm(true)),
        ]),
      ]),
    ]);
    this.root.append(header, el("div", { id: "banner", class: "banner", hidden: "hidden" }), this.view, modal);
  }

  private renderView(): void {
    this.markNav();
    this.view.replaceChildren();
    if (this.route === "library") this.mountLibrary();
    else if (this.route === "editor") this.mountEditor();
    else if (this.route === "play") this.mountPlay();
    else if (this.route === "convert") this.mountConvert();
    else if (this.route === "pitch") this.mountPitch();
    else if (this.route === "settings") this.mountSettings();
    else this.mountAbout();
  }

  private markNav(): void {
    for (const node of this.root.querySelectorAll<HTMLButtonElement>("[data-nav]")) {
      node.classList.toggle("is-current", node.dataset.nav === this.route);
    }
  }

  private setStatus(text: string): void {
    this.statusNode.textContent = text;
  }

  private setBanner(text: string | null): void {
    const banner = this.root.querySelector<HTMLElement>("#banner");
    if (!banner) return;
    if (!text) {
      banner.hidden = true;
      banner.textContent = "";
      return;
    }
    banner.hidden = false;
    banner.textContent = text;
  }

  private confirm(message: string): Promise<boolean> {
    const modal = this.root.querySelector<HTMLElement>("#modal");
    const text = this.root.querySelector("#modal-text");
    if (text) text.textContent = message;
    if (modal) modal.hidden = false;
    return new Promise((resolve) => {
      this.confirmResolve = resolve;
    });
  }

  private finishConfirm(value: boolean): void {
    const modal = this.root.querySelector<HTMLElement>("#modal");
    if (modal) modal.hidden = true;
    this.confirmResolve?.(value);
    this.confirmResolve = null;
  }

  private score(): Score | null {
    return this.history?.value ?? null;
  }

  private async refreshAndOpen(score: Score, route: Route = "editor"): Promise<void> {
    await putScore(score);
    this.history = new History(structuredClone(score));
    this.selection = { col: 0, cell: 0, slot: "main" };
    this.player?.setScore(score);
    this.setStatus("已儲存");
    this.go(route);
  }

  private scheduleSave(): void {
    const score = this.score();
    if (!score?.id) return;
    this.setStatus("儲存中…");
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => void this.saveNow(), 400);
  }

  private async saveNow(): Promise<void> {
    const score = this.score();
    if (!score?.id) return;
    score.updatedAt = new Date().toISOString();
    try {
      await putScore(score);
      this.setStatus("已儲存");
    } catch {
      this.setStatus("儲存失敗");
      this.setBanner("寫入瀏覽器儲存時失敗。請先匯出備份。");
    }
  }

  private commit(next: Score): void {
    this.history?.commit(next);
    this.player?.setScore(next);
    this.scheduleSave();
    this.redrawScore();
    this.syncFields();
  }

  private async mountLibrary(): Promise<void> {
    const host = el("section", { class: "library" });
    this.view.append(host);
    host.append(
      el("div", { class: "library-head" }, [
        el("div", {}, [
          el("h2", {}, ["我的曲目"]),
          el("p", { class: "lede" }, ["譜存在這台瀏覽器，沒有帳號。換電腦或清除資料前，請先匯出。"]),
        ]),
        el("div", { class: "row-actions" }, [
          button("新增曲目", { "data-action": "new", class: "btn primary" }, () => void this.createNew()),
          el("label", { class: "btn file-btn" }, [
            "匯入 JSON",
            el("input", { id: "import-file", type: "file", accept: ".json,application/json", "data-action": "import" }),
          ]),
        ]),
      ]),
    );
    const input = host.querySelector<HTMLInputElement>("#import-file");
    input?.addEventListener("change", () => {
      const file = input.files?.[0];
      if (file) void this.importFile(file);
      input.value = "";
    });
    const mine = el("div", { id: "my-scores", class: "cards" });
    const samples = el("div", { class: "sample-block" }, [
      el("h3", {}, ["內建練習"]),
      el("p", { class: "lede" }, ["只有自製練習曲，沒有民謠或出版譜。打開後會複製一份到你的曲目。"]),
    ]);
    const sampleRow = el("div", { class: "cards" });
    for (const sample of builtinScores()) {
      sampleRow.append(this.sampleCard(sample));
    }
    samples.append(sampleRow);
    host.append(mine, samples);
    await this.paintLibrary(mine);
  }

  private sampleCard(sample: Score): HTMLElement {
    const key = sample.title.includes("節奏") ? "rhythm" : "scale";
    return el("article", { class: "card" }, [
      el("h3", {}, [sample.title]),
      el("p", {}, [sample.source?.attribution ?? "自製"]),
      button("開啟範例", { "data-sample": key, class: "btn" }, () => {
        const copy = structuredClone(sample);
        copy.id = newId();
        copy.source = { ...copy.source, origin: "builtin" };
        void this.refreshAndOpen(copy);
      }),
    ]);
  }

  private async paintLibrary(host: HTMLElement): Promise<void> {
    const rows = await listScores();
    host.replaceChildren();
    if (rows.length === 0) {
      host.append(el("p", { class: "empty" }, ["還沒有曲目。可以新增，或開啟下面的練習。"]));
      return;
    }
    for (const row of rows) {
      host.append(
        el("article", { class: "card", "data-id": row.id }, [
          el("h3", {}, [row.title || "未命名"]),
          el("p", { class: "meta" }, [`${tuningLabel(row.basePitch)}　${row.updatedAt.slice(0, 16).replace("T", " ")}`]),
          el("div", { class: "row-actions" }, [
            button("開啟", { "data-open": row.id, class: "btn primary" }, () => void this.openId(row.id)),
            button("複製", { "data-copy": row.id }, () => void this.copyId(row.id)),
            button("匯出", { "data-export": row.id }, () => void this.exportId(row.id)),
            button("刪除", { "data-delete": row.id, class: "btn warn" }, () => void this.deleteId(row.id, row.title)),
          ]),
        ]),
      );
    }
  }

  private async createNew(): Promise<void> {
    const score = createScore({
      basePitch: this.settings.basePitch,
      shaku: this.settings.shaku,
      tempo: this.settings.tempo,
    });
    await this.refreshAndOpen(score);
  }

  private async openId(id: string): Promise<void> {
    const score = await getScore(id);
    if (!score) return;
    this.history = new History(score);
    this.selection = { col: 0, cell: 0, slot: "main" };
    this.player?.setScore(score);
    this.go("editor");
  }

  private async copyId(id: string): Promise<void> {
    const score = await getScore(id);
    if (!score) return;
    await this.refreshAndOpen(duplicateScore(score));
  }

  private async exportId(id: string): Promise<void> {
    const score = await getScore(id);
    if (score) this.download(score);
  }

  private async deleteId(id: string, title: string): Promise<void> {
    const ok = await this.confirm(`要刪除「${title || "未命名"}」嗎？刪了就不能復原，請先匯出備份。`);
    if (!ok) return;
    await deleteScore(id);
    if (this.score()?.id === id) this.history = null;
    const host = this.view.querySelector<HTMLElement>("#my-scores");
    if (host) await this.paintLibrary(host);
  }

  private async importFile(file: File): Promise<void> {
    this.setBanner(null);
    if (file.name.toLowerCase().endsWith(".mxl")) {
      this.setBanner("第一版不讀取壓縮的 .mxl。請在打譜軟體匯出未壓縮的 .musicxml，再到「轉譜」。");
      return;
    }
    if (!file.name.toLowerCase().endsWith(".json")) {
      this.setBanner("曲目匯入只接受 .sks.json。MusicXML 請改到「轉譜」。");
      return;
    }
    if (file.size > MAX_IMPORT_BYTES) {
      this.setBanner("檔案超過 2 MB，沒有匯入。");
      return;
    }
    const parsed = parseScoreJson(await file.text());
    if (!parsed.ok) {
      this.setBanner(parsed.error);
      return;
    }
    const score = withUniqueId(parsed.score, await existingIds());
    if (parsed.warnings.length) this.setBanner(parsed.warnings.join(""));
    await this.refreshAndOpen(score);
  }

  private download(score: Score): void {
    const blob = new Blob([serializeScore(score)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = el("a", { href: url, download: exportFilename(score) });
    link.style.display = "none";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  private mountEditor(): void {
    const score = this.score();
    if (!score) {
      this.view.append(el("section", { class: "empty-block" }, [
        el("h2", {}, ["還沒有打開曲目"]),
        button("回曲目", { class: "btn primary" }, () => this.go("library")),
      ]));
      return;
    }
    const layout = el("section", { class: "editor" });
    layout.append(this.editorToolbar(score), el("div", { class: "editor-body" }, [
      el("div", { id: "score-host", class: "score-wrap" }),
      this.editorSide(),
    ]));
    this.view.append(layout);
    this.redrawScore();
    this.syncFields();
  }

  private editorToolbar(score: Score): HTMLElement {
    const title = el("input", { id: "title-input", value: score.title, "aria-label": "曲名" }) as HTMLInputElement;
    title.addEventListener("input", () => {
      const current = this.score();
      if (!current) return;
      current.title = title.value;
      this.scheduleSave();
    });
    const tempo = el("input", { id: "tempo-input", type: "number", min: "20", max: "240", value: String(score.tempo ?? 80) }) as HTMLInputElement;
    tempo.addEventListener("input", () => {
      const current = this.score();
      if (!current) return;
      const value = Number(tempo.value);
      if (value > 0) current.tempo = value;
      this.scheduleSave();
    });
    const base = this.pitchSelect(score.tuning.basePitch, (value) => {
      const current = this.score();
      if (!current) return;
      current.tuning.basePitch = value;
      this.scheduleSave();
      this.paintSelectionFret();
    });
    base.id = "base-pitch";
    const shaku = this.shakuSelect(scoreShaku(score), (value) => {
      const current = this.score();
      if (!current) return;
      current.tuning.shaku = value;
      this.scheduleSave();
      this.redrawScore();
    });
    shaku.id = "shaku";
    return el("div", { class: "toolbar" }, [
      field("曲名", title),
      field("調弦", base),
      field("尺", shaku),
      field("速度", tempo),
      button("復原", { "data-action": "undo" }, () => this.undo()),
      button("重做", { "data-action": "redo" }, () => this.redo()),
      button("匯出", { "data-action": "export" }, () => {
        const current = this.score();
        if (current) this.download(current);
      }),
      button("列印", { "data-action": "print" }, () => window.print()),
      button("加一欄", { "data-action": "add-column" }, () => {
        const current = this.score();
        if (current) this.commit(addColumn(current));
      }),
      button("刪除這一欄", { "data-action": "delete-column" }, () => {
        const current = this.score();
        if (current) this.commit(deleteColumn(current, this.selection.col));
      }),
    ]);
  }

  private editorSide(): HTMLElement {
    const side = el("aside", { class: "side" });
    side.append(el("div", { id: "fret-host", class: "fret-wrap" }));
    for (const group of POSITION_GROUPS) {
      side.append(el("p", { class: "group-label" }, [group.name]));
      const grid = el("div", { class: "key-grid" });
      for (const position of group.positions) {
        grid.append(button(POSITION_LABEL[position], { "data-position": position, class: "key" }, () => this.typePosition(position)));
      }
      side.append(grid);
    }
    side.append(el("div", { class: "row-actions wrap" }, [
      button("高八度 イ", { "data-action": "octave" }, () => { this.octaveMode = !this.octaveMode; this.paintToggles(); }),
      button("半拍音", { "data-action": "half" }, () => { this.halfMode = !this.halfMode; this.selection.slot = this.halfMode ? "half" : "main"; this.paintToggles(); }),
      button("休符 ○", { "data-action": "rest" }, () => this.typeRest()),
      button("清除", { "data-action": "clear" }, () => this.clearCurrent()),
      button("掛音", { "data-action": "kake" }, () => this.toggleArt("kake")),
      button("打音", { "data-action": "uchi" }, () => this.toggleArt("uchi")),
      button("和弦", { "data-action": "chord" }, () => { this.chordMode = !this.chordMode; this.paintToggles(); }),
    ]));
    const lyrics = el("textarea", { id: "lyrics", rows: "3" }) as HTMLTextAreaElement;
    lyrics.addEventListener("input", () => {
      const current = this.score();
      if (!current) return;
      const column = current.columns[this.selection.col];
      if (column) column.lyrics = lyrics.value.slice(0, 200);
      this.scheduleSave();
      this.redrawScore();
    });
    const mark = el("input", { id: "mark-name", value: "A", maxlength: "8" }) as HTMLInputElement;
    side.append(
      field("這一欄的歌詞", lyrics),
      el("div", { id: "alt-host" }),
      field("反覆名稱", mark),
      el("div", { class: "row-actions wrap" }, [
        button("設為起點", { "data-action": "mark" }, () => this.applyMark(true)),
        button("設為返回", { "data-action": "jump" }, () => this.applyMark(false)),
        button("插入格", { "data-action": "insert-cell" }, () => {
          const current = this.score();
          if (current) this.commit(insertCell(current, this.selection.col, this.selection.cell));
        }),
        button("刪除格", { "data-action": "delete-cell" }, () => {
          const current = this.score();
          if (current) this.commit(deleteCellAt(current, this.selection.col, this.selection.cell));
        }),
      ]),
      el("details", {}, [
        el("summary", {}, ["鍵盤"]),
        el("p", { class: "help" }, ["男弦 a s d f，中弦 q w e r t y，女弦 u i o p [ ]。` 休符，Backspace 清除，' 高八度，\\ 半拍。方向鍵移動。Ctrl+Z 復原。"]),
      ]),
    );
    return side;
  }

  private typePosition(position: PositionCode): void {
    const current = this.score();
    if (!current || this.route !== "editor") return;
    const loc = { ...this.selection, slot: this.halfMode ? "half" as const : "main" as const };
    const next = inputPosition(current, loc, position, {
      octaveUp: this.octaveMode,
      half: this.halfMode,
      articulation: this.articulation,
      chord: this.chordMode,
    });
    if (!this.chordMode) this.selection = advance(next, loc);
    this.commit(next);
  }

  private typeRest(): void {
    const current = this.score();
    if (!current) return;
    const loc = { ...this.selection, slot: this.halfMode ? "half" as const : "main" as const };
    const next = inputRest(current, loc, this.halfMode);
    this.selection = advance(next, loc);
    this.commit(next);
  }

  private clearCurrent(): void {
    const current = this.score();
    if (!current) return;
    this.commit(clearSlot(current, { ...this.selection, slot: this.halfMode ? "half" : this.selection.slot }));
  }

  private toggleArt(kind: "kake" | "uchi"): void {
    this.articulation = this.articulation === kind ? null : kind;
    const current = this.score();
    if (current) {
      const next = setArticulation(current, this.selection, this.articulation);
      if (next !== current) this.history?.commit(next);
    }
    this.paintToggles();
    this.scheduleSave();
    this.redrawScore();
  }

  private applyMark(isStart: boolean): void {
    const current = this.score();
    const name = this.view.querySelector<HTMLInputElement>("#mark-name")?.value ?? "A";
    if (!current) return;
    this.commit(isStart ? setMark(current, this.selection, name) : setJump(current, this.selection, name));
  }

  private redrawScore(): void {
    const host = this.view.querySelector("#score-host");
    const score = this.score();
    if (!host || !score) return;
    const playing = this.route === "play" ? this.playingCell() : null;
    host.replaceChildren(renderScore(score, {
      selected: this.selection,
      playing,
      onSelect: (col, cell, slot) => {
        this.selection = { col, cell, slot };
        this.halfMode = slot === "half";
        if (this.route === "play") {
          this.loopAnchor(col, cell, false);
          this.redrawScore();
          return;
        }
        this.paintToggles();
        this.redrawScore();
      },
    }));
    this.paintAlts();
    this.paintSelectionFret();
    this.paintToggles();
  }

  private paintAlts(): void {
    const host = this.view.querySelector("#alt-host");
    const score = this.score();
    if (!host || !score) return;
    host.replaceChildren();
    const event = score.columns[this.selection.col]?.cells[this.selection.cell]?.[this.selection.slot];
    if (!event?.position) return;
    const relative = eventRelative(event, scoreShaku(score));
    if (relative == null) return;
    const choices = choicesForRelative(relative, scoreShaku(score)).filter(
      (item) => !(item.position === event.position && item.octaveUp === (event.octaveUp === true)),
    );
    if (choices.length === 0) return;
    const row = el("div", { class: "row-actions wrap" }, [el("span", { class: "group-label" }, ["同音的其他按法"])]);
    for (const choice of choices) {
      const label = `${choice.octaveUp ? "イ" : ""}${POSITION_LABEL[choice.position]}`;
      row.append(button(label, {
        "data-action": "use-alt",
        "data-position": choice.position,
        "data-octave": choice.octaveUp ? "1" : "0",
      }, () => {
        const current = this.score();
        if (!current) return;
        this.commit(replaceEventPosition(current, this.selection, choice.position, choice.octaveUp));
      }));
    }
    host.append(row);
  }

  private paintToggles(): void {
    const map: Record<string, boolean> = {
      octave: this.octaveMode,
      half: this.halfMode,
      kake: this.articulation === "kake",
      uchi: this.articulation === "uchi",
      chord: this.chordMode,
      fingering: this.showFingering,
    };
    for (const [action, on] of Object.entries(map)) {
      const node = this.view.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
      node?.classList.toggle("is-on", on);
      if (node) node.setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  private paintSelectionFret(): void {
    const host = this.view.querySelector("#fret-host");
    const score = this.score();
    if (!host || !score || this.route === "play") return;
    const event = score.columns[this.selection.col]?.cells[this.selection.cell]?.main
      ?? score.columns[this.selection.col]?.cells[this.selection.cell]?.half;
    const chord = (event?.chord ?? []).map((position) => ({ position, octaveUp: event?.octaveUp === true }));
    const active = [...activeFromEvent(event?.position, event?.octaveUp), ...chord];
    host.replaceChildren(renderFretboard(scoreShaku(score), active, this.showFingering));
  }

  private syncFields(): void {
    const score = this.score();
    if (!score) return;
    const title = this.view.querySelector<HTMLInputElement>("#title-input");
    if (title && document.activeElement !== title) title.value = score.title;
    const tempo = this.view.querySelector<HTMLInputElement>("#tempo-input");
    if (tempo && document.activeElement !== tempo) tempo.value = String(score.tempo ?? 80);
    const lyrics = this.view.querySelector<HTMLTextAreaElement>("#lyrics");
    const text = score.columns[this.selection.col]?.lyrics ?? "";
    if (lyrics && document.activeElement !== lyrics) lyrics.value = text;
    const base = this.view.querySelector<HTMLSelectElement>("#base-pitch");
    if (base) base.value = score.tuning.basePitch;
    const shaku = this.view.querySelector<HTMLSelectElement>("#shaku");
    if (shaku) shaku.value = scoreShaku(score);
  }

  private undo(): void {
    if (!this.history?.canUndo()) return;
    this.history.undo();
    this.player?.setScore(this.history.value);
    this.scheduleSave();
    this.redrawScore();
    this.syncFields();
  }

  private redo(): void {
    if (!this.history?.canRedo()) return;
    this.history.redo();
    this.player?.setScore(this.history.value);
    this.scheduleSave();
    this.redrawScore();
    this.syncFields();
  }

  private mountPlay(): void {
    const score = this.score();
    if (!score) {
      this.view.append(el("section", { class: "empty-block" }, [
        el("h2", {}, ["先打開一首曲，才能播放"]),
        button("回曲目", { class: "btn primary" }, () => this.go("library")),
      ]));
      return;
    }
    this.player?.setScore(score);
    const layout = el("section", { class: "play-layout" }, [
      el("div", { class: "transport" }, [
        button("播放", { "data-action": "play", class: "btn primary" }, () => void this.play()),
        button("暫停", { "data-action": "pause" }, () => this.pause()),
        button("停止", { "data-action": "stop" }, () => this.stopPlayback()),
        field("速度倍率", this.speedControl()),
        button("循環起點", { "data-action": "loop-start" }, () => this.loopAnchor(this.selection.col, this.selection.cell, true)),
        button("循環終點", { "data-action": "loop-end" }, () => this.setLoopEnd()),
        button("清除循環", { "data-action": "loop-clear" }, () => { this.loopStart = null; this.loopEnd = null; this.player?.setLoop(null); this.paintLoop(); }),
        button("顯示指法", { "data-action": "fingering" }, () => { this.showFingering = !this.showFingering; this.paintToggles(); this.paintPlayFret([]); }),
        el("p", { class: "hint" }, ["請按播放。瀏覽器要等你先按一下，才會出聲。點格子可以從那一格開始。"]),
        el("p", { id: "loop-label", class: "meta" }, [""]),
      ]),
      el("div", { id: "score-host", class: "score-wrap" }),
      el("div", { id: "fret-host", class: "fret-wrap" }),
    ]);
    this.view.append(layout);
    const stage = el("div", { class: "play-stage" });
    const scoreHost = layout.querySelector("#score-host");
    const fretHost = layout.querySelector("#fret-host");
    if (scoreHost && fretHost) {
      stage.append(scoreHost, fretHost);
      layout.append(stage);
    }
    this.redrawScore();
    this.paintPlayFret([]);
    this.paintLoop();
    this.paintToggles();
  }

  private speedControl(): HTMLElement {
    const input = el("input", { id: "speed", type: "range", min: "0.5", max: "2", step: "0.1", value: String(this.speed) }) as HTMLInputElement;
    const label = el("span", { id: "speed-value" }, [`${this.speed.toFixed(1)}×`]);
    input.addEventListener("input", () => {
      this.speed = Number(input.value);
      label.textContent = `${this.speed.toFixed(1)}×`;
      this.player?.setRate(this.speed);
    });
    return el("span", { class: "speed" }, [input, label]);
  }

  private async ensureAudio(): Promise<void> {
    if (!this.audio) {
      this.audio = new AudioContext();
      this.player = new Player(this.audio, this.source, this.audio);
      const score = this.score();
      if (score) this.player.setScore(score);
      this.source.setVolume(this.settings.volume);
    }
    if (this.audio.state === "suspended") await this.audio.resume();
    this.player?.setRate(this.speed);
    this.applyLoop();
  }

  private async play(): Promise<void> {
    const score = this.score();
    if (!score) return;
    await this.ensureAudio();
    const player = this.player;
    if (!player) return;
    player.setScore(score);
    player.setRate(this.speed);
    this.applyLoop();
    const beat = this.beatOfSelection();
    await player.play(beat);
    this.startAnimation();
  }

  private pause(): void {
    this.player?.pause();
    this.stopAnimation();
  }

  private stopPlayback(): void {
    this.player?.stop();
    this.stopAnimation();
    this.redrawScore();
    this.paintPlayFret([]);
  }

  private beatOfSelection(): number {
    const items = this.player?.items ?? [];
    const found = items.find((item) => item.column === this.selection.col && item.cell === this.selection.cell && item.slot === "main");
    return found?.gridBeat ?? 0;
  }

  private loopAnchor(col: number, cell: number, asStart: boolean): void {
    const score = this.score();
    if (!score) return;
    const items = this.player?.items.length ? this.player.items : buildTimeline(score).items;
    const found = items.find((item) => item.column === col && item.cell === cell && item.slot === "main");
    const beat = found?.gridBeat ?? 0;
    if (asStart || this.loopStart == null) this.loopStart = beat;
    this.paintLoop();
  }

  private setLoopEnd(): void {
    const beat = this.beatOfSelection();
    this.loopEnd = beat + 1;
    this.applyLoop();
    this.paintLoop();
  }

  private applyLoop(): void {
    if (this.loopStart == null || this.loopEnd == null) {
      this.player?.setLoop(null);
      return;
    }
    this.player?.setLoop({ start: this.loopStart, end: this.loopEnd });
  }

  private paintLoop(): void {
    const node = this.view.querySelector("#loop-label");
    if (!node) return;
    if (this.loopStart == null) node.textContent = "沒有循環";
    else node.textContent = `循環：第 ${this.loopStart} 拍到第 ${this.loopEnd ?? "?"} 拍`;
  }

  private startAnimation(): void {
    this.stopAnimation();
    const step = () => {
      if (!this.player?.playingNow) return;
      this.player.tick();
      this.paintPlayback();
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  private stopAnimation(): void {
    cancelAnimationFrame(this.frame);
  }

  private playingCell(): { col: number; cell: number } | null {
    if (!this.player?.playingNow) return null;
    const loc = cellAtBeat(this.player.items, this.player.currentBeat());
    return loc ? { col: loc.column, cell: loc.cell } : null;
  }

  private paintPlayback(): void {
    const player = this.player;
    if (!player) return;
    const beat = player.currentBeat();
    const loc = cellAtBeat(player.items, beat);
    this.view.querySelectorAll(".cell.is-playing").forEach((node) => node.classList.remove("is-playing"));
    if (loc) {
      const cell = this.view.querySelector(`[data-col="${loc.column}"][data-cell="${loc.cell}"] .cell`);
      cell?.classList.add("is-playing");
    }
    const sound = soundingAt(player.items, beat);
    const active = sound?.position
      ? [{ position: sound.position, octaveUp: sound.octaveUp }, ...(sound.chord ?? [])]
      : [];
    const key = active.map((item) => `${item.position}:${item.octaveUp ? 1 : 0}`).join(",") + `:${sound?.gridBeat ?? ""}`;
    if (key !== this.lastFretKey) {
      this.lastFretKey = key;
      this.paintPlayFret(active);
    }
    if (!player.playingNow) this.stopAnimation();
  }

  private paintPlayFret(active: { position: PositionCode; octaveUp?: boolean }[]): void {
    const host = this.view.querySelector("#fret-host");
    const score = this.score();
    if (!host || !score || this.route !== "play") return;
    host.replaceChildren(renderFretboard(scoreShaku(score), active, this.showFingering));
  }

  private mountConvert(): void {
    this.view.replaceChildren();
    const score = this.score();
    const base = score?.tuning.basePitch ?? this.settings.basePitch;
    const shaku = score ? scoreShaku(score) : this.settings.shaku;
    const jianpu = el("textarea", { id: "jianpu", rows: "6" }) as HTMLTextAreaElement;
    jianpu.value = this.jianpuText;
    jianpu.addEventListener("input", () => { this.jianpuText = jianpu.value; });
    const file = el("input", { id: "musicxml-file", type: "file", accept: ".musicxml,.xml,application/xml" }) as HTMLInputElement;
    const fileLabel = el("label", { class: "btn file-btn" }, [
      this.musicxmlName ? `已選擇 ${this.musicxmlName}` : "選擇 MusicXML",
      file,
    ]);
    file.addEventListener("change", () => {
      const picked = file.files?.[0];
      if (!picked) return;
      void picked.text().then((text) => {
        if (picked.name.toLowerCase().endsWith(".mxl") || text.startsWith("PK")) {
          this.setBanner("第一版不支援壓縮的 .mxl，請匯出未壓縮的 MusicXML。");
          return;
        }
        this.musicxml = text;
        this.musicxmlName = picked.name;
        const parsed = parseMusicXml(text, { partIndex: 0, voice: null });
        this.parts = parsed.parts;
        this.voices = parsed.voices;
        this.partIndex = 0;
        this.voice = parsed.voices[0] ?? null;
        this.setBanner(null);
        this.mountConvert();
      });
    });
    const transpose = el("input", { id: "transpose", type: "number", value: String(this.transpose), step: "1" }) as HTMLInputElement;
    transpose.addEventListener("input", () => { this.transpose = Number(transpose.value) || 0; });
    const auto = el("input", { id: "auto-octave", type: "checkbox" }) as HTMLInputElement;
    if (this.autoOctave) auto.checked = true;
    auto.addEventListener("change", () => { this.autoOctave = auto.checked; });
    const baseSelect = this.pitchSelect(base, () => undefined);
    baseSelect.id = "convert-base";
    const shakuSelect = this.shakuSelect(shaku, () => undefined);
    shakuSelect.id = "convert-shaku";
    const part = el("select", { id: "convert-part" }) as HTMLSelectElement;
    this.parts.forEach((item, index) => {
      const option = el("option", { value: String(index) }, [item.name]);
      if (index === this.partIndex) option.selected = true;
      part.append(option);
    });
    part.addEventListener("change", () => { this.partIndex = Number(part.value); });
    const voice = el("select", { id: "convert-voice" }) as HTMLSelectElement;
    for (const item of this.voices) {
      const option = el("option", { value: item }, [`聲部 ${item}`]);
      if (item === this.voice) option.selected = true;
      voice.append(option);
    }
    voice.addEventListener("change", () => { this.voice = voice.value; });
    this.view.append(el("section", { class: "convert" }, [
      el("h2", {}, ["轉成工工四"]),
      el("p", { class: "lede" }, ["簡譜的 1 在中央八度是第 4 八度（1=C 的 1 是 C4，1, 是 C3）。超出音域會標出來，不會默默消失。"]),
      el("div", { class: "convert-grid" }, [
        el("div", {}, [el("h3", {}, ["簡譜文字"]), jianpu]),
        el("div", {}, [
          el("h3", {}, ["MusicXML"]),
          fileLabel,
          this.parts.length ? field("樂譜聲部", part) : null,
          this.voices.length > 1 ? field("聲部", voice) : null,
        ]),
      ]),
      el("div", { class: "toolbar" }, [
        field("調弦", baseSelect),
        field("尺", shakuSelect),
        field("移調（半音）", transpose),
        el("label", { class: "check" }, [auto, "自動移八度"]),
        button("轉換簡譜", { "data-action": "convert", class: "btn primary" }, () => this.convertJianpuFromForm()),
        button("轉換 MusicXML", { "data-action": "convert-xml" }, () => this.convertXmlFromForm()),
        button("放入編輯器", { "data-action": "adopt", class: "btn" }, () => void this.adoptPreview()),
      ]),
      el("div", { id: "issues" }),
      el("div", { id: "preview-host", class: "score-wrap" }),
    ]));
    this.paintIssues();
    this.paintPreview();
  }

  private formTuning(): { base: string; shaku: Shaku } {
    return {
      base: this.view.querySelector<HTMLSelectElement>("#convert-base")?.value ?? this.settings.basePitch,
      shaku: (this.view.querySelector<HTMLSelectElement>("#convert-shaku")?.value ?? "low") as Shaku,
    };
  }

  private convertJianpuFromForm(): void {
    const { base, shaku } = this.formTuning();
    this.convertJianpu(base, shaku);
  }

  private convertXmlFromForm(): void {
    const { base, shaku } = this.formTuning();
    if (!this.musicxml.trim()) {
      this.setBanner("請先選擇未壓縮的 MusicXML 檔。");
      return;
    }
    this.convertXml(base, shaku);
  }

  private convertJianpu(base: string, shaku: Shaku): void {
    const parsed = parseJianpu(this.jianpuText);
    const made = notesToScore(parsed.notes, {
      basePitch: base,
      shaku,
      transpose: this.transpose,
      autoOctave: this.autoOctave,
      tempo: parsed.tempo,
      title: "簡譜轉入",
      origin: "import-jianpu",
    });
    this.preview = made.score;
    this.issues = [...parsed.issues, ...made.issues];
    this.paintIssues();
    this.paintPreview();
  }

  private convertXml(base: string, shaku: Shaku): void {
    const parsed = parseMusicXml(this.musicxml, { partIndex: this.partIndex, voice: this.voice });
    this.parts = parsed.parts;
    this.voices = parsed.voices;
    if (parsed.issues.some((issue) => issue.severity === "error")) {
      this.preview = null;
      this.issues = parsed.issues;
      this.paintIssues();
      this.paintPreview();
      return;
    }
    const made = notesToScore(parsed.notes, {
      basePitch: base,
      shaku,
      transpose: this.transpose,
      autoOctave: this.autoOctave,
      title: parsed.parts[this.partIndex]?.name || "MusicXML 轉入",
      origin: "import-musicxml",
    });
    this.preview = made.score;
    this.issues = [...parsed.issues, ...made.issues];
    this.paintIssues();
    this.paintPreview();
  }

  private paintIssues(): void {
    const host = this.view.querySelector("#issues");
    if (!host) return;
    host.replaceChildren();
    if (this.issues.length === 0) return;
    const list = el("ul", { class: "issues" });
    for (const issue of this.issues) {
      list.append(el("li", { class: `issue issue-${issue.severity}` }, [issue.message]));
    }
    host.append(list);
  }

  private paintPreview(): void {
    const host = this.view.querySelector("#preview-host");
    if (!host) return;
    host.replaceChildren(this.preview ? renderScore(this.preview) : el("p", { class: "empty" }, ["轉換後的譜會出現在這裡。"]));
  }

  private async adoptPreview(): Promise<void> {
    if (!this.preview) {
      this.setBanner("請先轉換，再放入編輯器。");
      return;
    }
    const score = withUniqueId(this.preview, await existingIds());
    await this.refreshAndOpen(score);
  }

  private mountPitch(): void {
    const blocked = micBlockedReason(window.isSecureContext);
    const readout = el("p", { id: "pitch-readout", class: "readout" }, ["—"]);
    const status = el("p", { id: "pitch-status", class: "pitch-status" }, ["尚未偵測"]);
    const meter = el("div", { class: "cents" }, [el("span", { id: "needle" })]);
    const stats = el("p", { id: "follow-stats", class: "meta" }, [""]);
    const target = el("p", { id: "follow-target", class: "readout small" }, [""]);
    this.view.append(el("section", { class: "pitch" }, [
      el("h2", {}, ["音準檢查"]),
      el("p", { class: "lede" }, ["聲音只在這台電腦上判斷，不會錄音，也不會上傳。"]),
      blocked ? el("p", { id: "mic-blocked", class: "banner" }, [blocked]) : el("p", { class: "hint" }, ["這是安全連線，可以開啟麥克風。"]),
      el("div", { class: "row-actions" }, [
        button("調音器", { "data-mode": "tuner" }, () => { this.pitchMode = "tuner"; this.paintPitchMode(); }),
        button("跟譜", { "data-mode": "follow" }, () => { this.pitchMode = "follow"; this.follow = createFollow(); this.paintPitchMode(); this.paintFollow(); }),
        button(blocked ? "麥克風不可用" : "開啟麥克風", { id: "mic-button", "data-action": "mic", class: "btn primary" }, () => void this.toggleMic()),
        button("重來", { "data-action": "follow-reset" }, () => { this.follow = createFollow(); this.paintFollow(); }),
      ]),
      readout,
      status,
      meter,
      target,
      stats,
      el("div", { id: "open-strings", class: "row-actions" }),
    ]));
    const micButton = this.view.querySelector<HTMLButtonElement>("#mic-button");
    if (blocked && micButton) micButton.disabled = true;
    this.paintOpenStrings();
    this.paintPitchMode();
    this.paintFollow();
  }

  private paintOpenStrings(): void {
    const host = this.view.querySelector("#open-strings");
    const score = this.score();
    const base = score?.tuning.basePitch ?? this.settings.basePitch;
    const names = openStringPitches(base);
    if (!host || !names) return;
    const baseMidi = placementMidi(base);
    host.replaceChildren(
      el("span", { class: "group-label" }, ["開放弦目標"]),
      button(`合 ${names.ai}`, { "data-target": "ai" }, () => { this.tunerTarget = baseMidi; }),
      button(`四 ${names.yon}`, { "data-target": "yon" }, () => { this.tunerTarget = baseMidi == null ? null : baseMidi + 5; }),
      button(`工 ${names.kou}`, { "data-target": "kou" }, () => { this.tunerTarget = baseMidi == null ? null : baseMidi + 12; }),
      button("最近的音", { "data-target": "any" }, () => { this.tunerTarget = null; }),
    );
  }

  private paintPitchMode(): void {
    for (const mode of ["tuner", "follow"] as const) {
      this.view.querySelector(`[data-mode="${mode}"]`)?.classList.toggle("is-on", this.pitchMode === mode);
    }
  }

  private async toggleMic(): Promise<void> {
    if (micBlockedReason(window.isSecureContext)) return;
    if (this.mic) {
      this.stopMic();
      const buttonNode = this.view.querySelector("#mic-button");
      if (buttonNode) buttonNode.textContent = "開啟麥克風";
      return;
    }
    try {
      this.mic = await startMicrophone((frame) => this.onPitchFrame(frame));
      const buttonNode = this.view.querySelector("#mic-button");
      if (buttonNode) buttonNode.textContent = "關閉麥克風";
    } catch {
      this.setBanner("無法開啟麥克風。請允許這個網站使用麥克風。");
    }
  }

  private stopMic(): void {
    this.mic?.stop();
    this.mic = null;
    window.clearTimeout(this.followTimer);
  }

  private onPitchFrame(frame: PitchFrame): void {
    if (this.route !== "pitch") return;
    if (this.pitchMode === "tuner") {
      this.paintJudge(judgePitch(frame, this.tunerTarget));
      return;
    }
    const before = this.follow.phase;
    const stepped = stepFollow(this.follow, frame, this.currentTargets(), performance.now());
    this.follow = stepped.state;
    if (before !== "judging" && this.follow.phase === "judging") {
      window.clearTimeout(this.followTimer);
      this.followTimer = window.setTimeout(() => {
        this.onPitchFrame({ frequency: null, clarity: 0, rms: 0 });
      }, FOLLOW_WINDOW_MS + 40);
    }
    if (stepped.finished) this.paintJudge(stepped.finished);
    this.paintFollow();
  }

  private currentTargets(): { midi: number; label: string }[] {
    const score = this.score();
    if (!score) return [];
    return attacksOf(buildTimeline(score)).map((item) => ({
      midi: item.midi ?? 0,
      label: item.position ? eventLabel({ position: item.position, octaveUp: item.octaveUp }) : "?",
    }));
  }

  private paintJudge(result: JudgeResult): void {
    const readout = this.view.querySelector("#pitch-readout");
    const status = this.view.querySelector("#pitch-status");
    const needle = this.view.querySelector<HTMLElement>("#needle");
    if (readout) readout.textContent = result.noteName ?? "—";
    if (status) {
      const cents = result.cents == null ? "" : `　${result.cents > 0 ? "+" : ""}${result.cents.toFixed(0)} 音分`;
      const target = result.targetName ? `（目標 ${result.targetName}）` : "";
      status.textContent = `${statusLabel(result.status)}${cents}${target}`;
      status.setAttribute("data-status", result.status);
    }
    if (needle) {
      const cents = Math.max(-50, Math.min(50, result.cents ?? 0));
      needle.style.left = `${50 + cents}%`;
    }
  }

  private paintFollow(): void {
    const target = this.view.querySelector("#follow-target");
    const stats = this.view.querySelector("#follow-stats");
    const targets = this.currentTargets();
    if (target) {
      if (this.pitchMode !== "follow") target.textContent = "";
      else if (!this.score()) target.textContent = "先打開一首曲，才能跟譜。";
      else if (this.follow.index >= targets.length) target.textContent = targets.length ? "這一段彈完了。" : "這首譜沒有可以判定的音。";
      else target.textContent = `下一個：${targets[this.follow.index].label}`;
    }
    if (stats) {
      const summary = followScore(this.follow.results);
      stats.textContent = this.pitchMode === "follow" ? `正確 ${summary.correct}／${summary.total}` : "";
    }
  }

  private mountSettings(): void {
    const base = this.pitchSelect(this.settings.basePitch, (value) => this.updateSettings({ basePitch: value }));
    const shaku = this.shakuSelect(this.settings.shaku, (value) => this.updateSettings({ shaku: value }));
    const volume = el("input", { id: "volume", type: "range", min: "0", max: "1", step: "0.05", value: String(this.settings.volume) }) as HTMLInputElement;
    volume.addEventListener("input", () => {
      this.updateSettings({ volume: Number(volume.value) });
      this.source.setVolume(Number(volume.value));
    });
    const finger = el("input", { id: "show-fingering", type: "checkbox" }) as HTMLInputElement;
    finger.checked = this.settings.showFingering;
    finger.addEventListener("change", () => {
      this.showFingering = finger.checked;
      this.updateSettings({ showFingering: finger.checked });
    });
    const tempo = el("input", { id: "default-tempo", type: "number", min: "20", max: "240", value: String(this.settings.tempo) }) as HTMLInputElement;
    tempo.addEventListener("change", () => this.updateSettings({ tempo: Number(tempo.value) || 80 }));
    this.view.append(el("section", { class: "settings" }, [
      el("h2", {}, ["設定"]),
      el("p", { class: "lede" }, ["這些偏好存在這台瀏覽器，用來當新曲的預設值。"]),
      field("新曲的調弦", base),
      field("新曲的尺", shaku),
      field("新曲的速度", tempo),
      field("音量", volume),
      el("label", { class: "check" }, [finger, "顯示指法"]),
    ]));
  }

  private updateSettings(patch: Partial<Settings>): void {
    this.settings = { ...this.settings, ...patch };
    saveSettings(this.settings);
    this.setStatus("設定已儲存");
  }

  private mountAbout(): void {
    const rows = ["ai", "otsu", "ro", "shitaro", "yon", "jo", "chu", "shaku", "shakuSharp", "shitashaku", "kou", "go", "roku", "shichi", "hachi", "kyu"] as const;
    const body = el("tbody");
    for (const position of rows) {
      const place = placementOf(position, false, "low");
      const midi = 48 + place.relative;
      body.append(el("tr", {}, [
        el("td", {}, [POSITION_LABEL[position]]),
        el("td", {}, [String(place.relative)]),
        el("td", {}, [tuningPitchName(midi)]),
        el("td", {}, [["男弦", "中弦", "女弦"][place.stringId]]),
      ]));
    }
    this.view.append(el("section", { class: "about" }, [
      el("h2", {}, ["怎麼用"]),
      el("ol", {}, [
        el("li", {}, ["在「曲目」新增或打開練習。譜會自動存在這台瀏覽器。"]),
        el("li", {}, ["在「編輯」點譜字。直書、由右往左。半拍音寫在格子下緣。"]),
        el("li", {}, ["在「播放」聽合成的撥弦聲，指板會跟著亮。位置只供參考。"]),
        el("li", {}, ["在「轉譜」貼簡譜，或選未壓縮的 MusicXML。"]),
        el("li", {}, ["「音準」需要 https 或 localhost。用內網的 http 打開時，麥克風不能用，其他功能可以。"]),
      ]),
      el("h2", {}, ["本調子、合＝C3"]),
      el("div", { class: "table-wrap" }, [
        el("table", {}, [
          el("thead", {}, [el("tr", {}, [el("th", {}, ["譜字"]), el("th", {}, ["相對半音"]), el("th", {}, ["音高"]), el("th", {}, ["弦"])])]),
          body,
        ]),
      ]),
      el("h2", {}, ["授權與來源"]),
      el("p", {}, ["這個網站以 MIT 授權公開。著作權人 Bruce Wang（brucewang-tw），2026。"]),
      el("p", {}, ["工工四字形來自 threedaymonk/kunkunshi-symbols，Unlicense。音高偵測使用 pitchy 4.1.0（MIT）。沒有放入有版權疑慮的樂譜或音源。範例曲是自製練習。"]),
      el("p", {}, ["threedaymonk/kunkunshi 沒有授權檔，本專案沒有複製它的程式。"]),
    ]));
  }

  private pitchSelect(value: string, onChange: (value: string) => void): HTMLSelectElement {
    const select = el("select", {}) as HTMLSelectElement;
    for (const pitch of BASE_PITCH_OPTIONS) {
      const option = el("option", { value: pitch }, [tuningLabel(pitch)]);
      if (pitch === value) option.selected = true;
      select.append(option);
    }
    select.addEventListener("change", () => onChange(select.value));
    return select;
  }

  private shakuSelect(value: Shaku, onChange: (value: Shaku) => void): HTMLSelectElement {
    const select = el("select", {}) as HTMLSelectElement;
    for (const [id, label] of [["low", "低尺"], ["high", "高尺"]] as const) {
      const option = el("option", { value: id }, [label]);
      if (id === value) option.selected = true;
      select.append(option);
    }
    select.addEventListener("change", () => onChange(select.value as Shaku));
    return select;
  }

  private onKey(event: KeyboardEvent): void {
    if (this.route !== "editor" || !this.score()) return;
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
    if (event.metaKey || event.ctrlKey) {
      if (event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) this.redo();
        else this.undo();
      } else if (event.key.toLowerCase() === "y") {
        event.preventDefault();
        this.redo();
      }
      return;
    }
    const position = KEY_TO_POSITION[event.key];
    if (position) {
      event.preventDefault();
      this.typePosition(position);
      return;
    }
    if (event.key === "`") { this.typeRest(); return; }
    if (event.key === "Backspace") { event.preventDefault(); this.clearCurrent(); return; }
    if (event.key === "'") { this.octaveMode = !this.octaveMode; this.paintToggles(); return; }
    if (event.key === "\\") { this.halfMode = !this.halfMode; this.paintToggles(); return; }
    if (event.key === "k") { this.toggleArt("kake"); return; }
    if (event.key === "h") { this.toggleArt("uchi"); return; }
    const score = this.score();
    if (!score) return;
    if (event.key === "ArrowDown") { event.preventDefault(); this.selection = advance(score, this.selection); this.redrawScore(); }
    else if (event.key === "ArrowUp") { event.preventDefault(); this.selection = advance(score, this.selection, true); this.redrawScore(); }
    else if (event.key === "ArrowLeft") {
      event.preventDefault();
      this.selection = { ...this.selection, col: Math.min(score.columns.length - 1, this.selection.col + 1), slot: "main" };
      this.redrawScore();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      this.selection = { ...this.selection, col: Math.max(0, this.selection.col - 1), slot: "main" };
      this.redrawScore();
    }
  }

  private installTestHook(): void {
    if (!new URLSearchParams(location.search).has("e2e")) return;
    const hooks = window as unknown as { __feedPitch?: (frame: PitchFrame) => void };
    hooks.__feedPitch = (frame) => this.onPitchFrame(frame);
  }
}

function placementMidi(basePitch: string): number | null {
  return parseScientificPitch(basePitch);
}

function tuningPitchName(midi: number): string {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${names[pc].replace("#", "♯")}${octave}`;
}

