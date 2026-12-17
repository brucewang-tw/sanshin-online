import { createScore } from "../model/score";
import type { Cell, PositionCode, Score, ScoreEvent } from "../model/types";

function note(position: PositionCode, extra: Partial<ScoreEvent> = {}): Cell {
  return { main: { position, ...extra } };
}

function rest(): Cell {
  return { main: { rest: true } };
}

function column(cells: Cell[], lyrics = ""): { lyrics: string; cells: Cell[] } {
  const padded = cells.slice();
  while (padded.length < 12) padded.push({});
  return { lyrics, cells: padded };
}

/** 自製，不是任何一首既有曲子。由低到高再回來，中間放一個休符。 */
export function scaleEtude(): Score {
  const up: PositionCode[] = ["ai", "otsu", "ro", "yon", "jo", "chu", "shaku", "kou", "go", "roku", "shichi", "hachi"];
  const down: PositionCode[] = ["kyu", "hachi", "shichi", "roku", "go", "kou", "shaku", "chu", "jo", "yon", "ro", "otsu"];
  return createScore({
    title: "自製音階練習",
    basePitch: "C3",
    shaku: "low",
    tempo: 72,
    origin: "builtin",
    license: "自製",
    attribution: "本專案自製的練習曲，不是傳統民謠，也沒有引用出版譜。",
    columns: [
      column(up.map((position) => note(position)), "上"),
      column([note("kyu"), rest(), ...down.slice(0, 10).map((position) => note(position))], "下"),
      column([note("ai", { beats: 2 }), {}, note("kou"), note("yon"), note("ai")], "收"),
    ],
  });
}

/** 自製節奏：半拍、掛音、休符、兩拍延長，以及一次反覆。 */
export function rhythmEtude(): Score {
  const cells: Cell[] = [
    { mark: "A", main: { position: "kou", beats: 0.5 }, half: { position: "go", articulation: "kake" } },
    { main: { position: "roku" } },
    { main: { rest: true } },
    { main: { position: "go", beats: 2 } },
    {},
    { main: { position: "shaku", articulation: "uchi" } },
    { main: { position: "yon" } },
    { jump: "A", main: { position: "kou" } },
  ];
  return createScore({
    title: "自製節奏練習",
    basePitch: "C3",
    shaku: "low",
    tempo: 80,
    origin: "builtin",
    license: "自製",
    attribution: "本專案自製的練習曲，用來試半拍、掛音、打音、延長與反覆。",
    columns: [column(cells, "練習")],
  });
}

export function builtinScores(): Score[] {
  return [scaleEtude(), rhythmEtude()];
}
