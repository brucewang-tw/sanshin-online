> 本文件已於 2026-12-17 經 Bruce 確認，作為規格依據保留。
> 同日追加決定（公開 repo、MIT、部署方式、「合」＝ C3）寫在 [PRD.md](./PRD.md)、[SDD.md](./SDD.md)、[open-questions.md](./open-questions.md)，不回溯改寫這份研究紀錄。

# 既有專案與函式庫評估（existing-projects）

- 版本：v0　日期：2026-12-17（台北時間）
- 用途：之後作為 SDD「採用的既有專案與授權」一節的基礎。
- 授權確認方式：查看 repo 內的 LICENSE 檔、package.json、專案頁面聲明。查不到寫「待定」。
- 「最後更新」：GitHub 取最後推送時間（pushed_at，已換算為日期），SourceForge 取頁面顯示的 Last Update。
- 採用建議用語：**採用**（建議直接使用）、**參考**（看設計／格式，不複製程式碼）、**不採用**、**待確認**。

---

## A. 工工四相關既有專案

| 名稱 | 網址 | 授權 | 最後更新 | 可用於哪個功能 | 採用建議 |
|---|---|---|---|---|---|
| threedaymonk/kunkunshi | https://github.com/threedaymonk/kunkunshi | **待定**：沒有 LICENSE 檔，GitHub API 顯示無授權；package.json 寫 `"license": "ISC"`，但該檔 name／repository 指向 `threedaymonk/aiotsu`，疑似沿用，不能當作本 repo 的授權 | 已封存；最後推送 2022-02-13（台北）；最後 commit 2019-12-02（台北） | (1) 資料格式：aor 文字記譜（ASCII 助記符、時值分數、`^` 上撥、`'` 打弦、反覆箭頭、`[ ]` 和弦）；kks JSON 交換格式（標示 DRAFT，含 title、tuning、shaku、tempo、note/chord/mark/jump 事件）。(4) 轉譜：JS PEG 解析器、kks→LilyPond，輸出五線譜＋三線譜對照 | **參考**。kks 的資料模型（位置碼、時值、調子、尺高低）設計清楚，可參考來設計我們自己的 JSON 格式；在作者確認授權前**不複製程式碼、文法檔或範例曲**。LilyPond 需在伺服器執行，第一版不建議依賴。 |
| threedaymonk/kunkunshi-symbols | https://github.com/threedaymonk/kunkunshi-symbols | Unlicense（公有領域） | 2026-09-13（台北） | (1)(3) 工工四字形：一般漢字、Unicode 沒有的變體字（ｲ、ﾛ 前綴）、休符 ○、打弦、上撥、♯♭、指法記號，SVG 格式 | **採用**（候選）。可解決特殊字形與字型授權問題。 |
| KunkunshiEditor（SourceForge，作者 andrekhorie） | https://sourceforge.net/projects/kunkunshi/ ；原始碼 SVN：https://svn.code.sf.net/p/kunkunshi/code/ | 專案頁標示 MIT License；SVN 根目錄沒有 LICENSE 檔 | 2013-04-19 | (1) 桌面 Java SWT 工工四檢視／編輯器；相依 jfugue-4.0.3、swt、xstream-1.3.1 | **參考**。技術老舊、非網頁，且下載區目前沒有檔案；不適合作為基礎。 |
| kicks（Kunkunshi Editor） | https://github.com/simoncolston/kicks | GPL-2.0 | 2026-11-06（台北） | (1) Java 編輯器，含 `kicksabc` 文字記譜，可輸出 PDF | **參考**。GPL 會影響我們的授權選擇；是否開源我們的 repo 待定。 |
| kunkunshi_tools（KKML） | https://github.com/totochan215/kunkunshi_tools | **待定**：沒有 LICENSE 檔 | 2026-12-12（台北） | (1) KKML 文字格式（含聲樂、歌詞、反覆、裝飾音）、KKML→SVG/PDF/MIDI、Portama JSON 轉換 | **參考**（格式設計）。授權未明，不複製。其文件也指出 Portama 字型無明確授權。 |
| 工工四 Maker | https://github.com/gabriel-matsuda/kunkunshi-maker | MIT | 2026-07-11（台北） | (1) 瀏覽器工工四編輯器：11 欄 × 12 列、多頁、歌詞、上撥記號、半拍音、反覆記號、列印 PDF；介面有英／葡／西／日文 | **參考**為主；若要重用程式碼，MIT 允許，但需保留版權聲明。 |
| 工工四プレイヤー（kunkunshi-player） | https://github.com/tomu-ai963/kunkunshi-player | MIT | 2026-09-11（台北） | (2)(3) 文字工工四連續播放、棹上勘所點擊發音；本調子 C3–F3–C4；用 Karplus-Strong 合成，可換成取樣 | **參考**；可在遵守 MIT 的前提下評估重用合成或顯示程式。 |
| clemeno/kunkunshi-editor-okinawa-sanshin-partitions | https://github.com/clemeno/kunkunshi-editor-okinawa-sanshin-partitions | MIT | 2022-09-04（台北） | (1) 工工四編輯器 | 參考（README 幾乎沒有說明）。 |
| ponlawat-w/kunkunsi-app | https://github.com/ponlawat-w/kunkunsi-app | **待定**：沒有 LICENSE 檔 | 2022-01-09（台北） | (1) 製作工工四的網頁應用 | 不採用（授權未明）。 |
| Kunkunshi Editor（商業，Rafael López García，Android） | https://phy-development.github.io/software/kunkunshi-editor/ | 閉源，©2020 All rights reserved | 待定 | 功能參考：12×12 譜格、多種調子（chindami）與調弦高度、歌詞與聲樂譜、播放並標示目前音符、跟彈練習介面、匯出 PDF／MusicXML／MIDI、自動存檔 | **只參考功能，不可抄**。 |
| 工工四ポケット（商業 App，UNE SHOJI） | https://play.google.com/store/apps/details?id=com.sanshin_kunkunshi | 閉源 | 2026-09-08 | 功能參考：輸入工工四後播放、創作、保存、歌詞顯示 | **只參考功能，不可抄**。 |
| Portama（ポーたま） | https://portama.com/ | 閉源；其字型標示 Copyright (c) 2026, feava，無明確授權（轉引自 kunkunshi_tools 文件） | 待定 | 功能參考：工工四編輯器與社群 | **只參考，不使用其字型或素材**。 |
| 爆速工工四 | https://note.com/shiny_serval595/n/n780007b7b681 | 待定 | 文章日期 2026-09-18 | 功能參考：免費 Web 工工四製作、按鈕／鍵盤輸入、裝飾音記號、PDF | **只參考**。 |

---

## B. 三線音源

| 名稱 | 網址 | 授權 | 最後更新 | 可用於哪個功能 | 採用建議 |
|---|---|---|---|---|---|
| bunagaa SanshinTangaa.sf2 | https://bunagaa.bitbucket.io/bunagaa_MuseScore3/SanshinTangaa.sf2 | **待定**：資料夾沒有授權檔、網站沒有使用條款；sf2 內版權欄為「bunagaa urugai」 | 該 commit 2025-07-23（台北） | (2) 播放三線聲音 | **待確認**。未取得作者書面同意前不使用、不放入 repo。同意後仍需確認可否再散布（網站會把音源送到使用者瀏覽器）。 |
| bunagaa SanshinBunagaa.sf2 | 同一資料夾 | 待定（同上） | 同上 | (2) | 同上 |
| Freesound sanshintuning.mp3 | https://freesound.org/people/morgantj/sounds/59665/ | CC BY | 上傳 2008-08-31 | — | 不採用（現場調音錄音，不是單音取樣）。 |
| Karplus-Strong 自行實作 | 演算法說明例：https://audiojs.dev/web-audio-api/examples/karplus-strong/ | 自行撰寫 | — | (2) | **採用**作為第一版預設音源（零素材授權風險），之後可換成自錄取樣。 |
| 自錄三線取樣 | — | 自製 | — | (2) | **建議**：若 Bruce 或同好能錄，音色最佳。 |

---

## C. 麥克風音高偵測

| 名稱 | 網址 | 授權 | 最後更新 | 可用於哪個功能 | 採用建議 |
|---|---|---|---|---|---|
| pitchy | https://github.com/ianprime0509/pitchy | 0BSD（LICENSE 檔；npm 與 GitHub 皆標 0BSD） | 2026-12-09（台北） | (5) McLeod Pitch Method，純 JS，適合即時調音 | **採用**（首選）。授權寬鬆、體積小。 |
| pitchfinder | https://www.npmjs.com/package/pitchfinder | GNU v3（npm 標示） | npm 更新 2025-12-16 | (5) | 不採用（GPL，除非決定整個網站採 GPL）。 |
| ml5.js | https://github.com/ml5js/ml5-next-gen | ml5 自訂授權（要求遵守 Code of Conduct；npm 標 MIT） | 2026-12-08（台北） | (5) 機器學習音高偵測 | 暫不採用（需載入模型，無 GPU 伺服器不是問題但前端較重；授權條件較多）。 |

---

## D. 五線譜／簡譜顯示與解析

| 名稱 | 網址 | 授權 | 最後更新 | 可用於哪個功能 | 採用建議 |
|---|---|---|---|---|---|
| OpenSheetMusicDisplay（OSMD） | https://github.com/opensheetmusicdisplay/opensheetmusicdisplay | BSD-3-Clause | 2026-12-02（台北） | (4) 顯示 MusicXML，並可讀取其解析後的音符資料 | **採用**（候選）：若第一版要顯示匯入的五線譜。 |
| VexFlow | https://github.com/vexflow/vexflow | MIT | 2026-12-16（台北） | (4) 自行繪製五線譜 | 參考／備選（OSMD 底層使用 VexFlow）。 |
| abcjs | https://github.com/paulrosen/abcjs | MIT（LICENSE.md） | 2026-12-14（台北） | (4) ABC 文字輸入、解析、顯示、播放 | **採用**（候選）：若支援 ABC 輸入。 |
| music21j | https://www.npmjs.com/package/music21j | BSD-3-Clause（npm 標示） | npm 更新 2026-09-29 | (4) 音樂理論運算 | 備選。 |
| Verovio | https://github.com/rism-digital/verovio | LGPL-3.0 | 2026-11-03（台北） | (4) 樂譜排版 | 備選（LGPL，前端打包要注意）。 |
| musicxml-interfaces | https://www.npmjs.com/package/musicxml-interfaces | AGPL-3.0（npm 標示） | npm 更新 2022-08-18 | (4) MusicXML 解析 | 不採用（AGPL）。 |
| numbered-musical-notation（nmn） | https://github.com/yupingso/numbered-musical-notation | MIT | 待定 | (4) 簡譜文字格式的參考 | **參考**格式設計。 |
| tonal | https://github.com/tonaljs/tonal | MIT | 2026-12-01（台北） | (4) 音名、移調計算 | 採用（候選）。 |
| Peggy | https://github.com/peggyjs/peggy | MIT | 2026-10-20（台北） | (1)(4) 自訂文字格式解析器（PEG） | 採用（候選）。threedaymonk 用的 pegjs 是 Peggy 的前身。 |

---

## E. Web Audio 播放

| 名稱 | 網址 | 授權 | 最後更新 | 可用於哪個功能 | 採用建議 |
|---|---|---|---|---|---|
| Tone.js | https://github.com/Tonejs/Tone.js | MIT | 2026-12-15（台北） | (2)(3) 排程播放、Transport、取樣播放、合成 | **採用**（候選）。 |
| soundfont-player | https://github.com/danigb/soundfont-player | MIT | 已封存；最後推送 2023-05-16（台北） | (2) 播放 SoundFont 轉出的音源 | 不採用（已封存）。 |
| js-synthesizer | https://github.com/jet2jet/js-synthesizer | BSD-3-Clause | 2026-08-05（台北） | (2) 在瀏覽器用 FluidSynth（WebAssembly）播放 sf2 | 備選：只有在取得可用的 sf2 後才需要。 |
| SpessaSynth（spessasynth_lib） | https://github.com/spessasus/spessasynth_lib | Apache-2.0 | 2026-12-08（台北） | (2) 瀏覽器 SoundFont 合成器 | 備選（同上）。 |

---

## F. 樂譜 OCR（第一版不列入，僅備查）

| 名稱 | 網址 | 授權 | 最後更新 | 採用建議 |
|---|---|---|---|---|
| homr | https://github.com/liebharc/homr | AGPL-3.0 | 2026-12-16（台北） | 待討論 |
| Mozart | https://github.com/aashrafh/Mozart | Apache-2.0 | 2022-08-24（台北） | 待討論 |

---

## 小結

1. 工工四字形：可用 threedaymonk/kunkunshi-symbols（Unlicense）。
2. 資料格式：參考 kks（DRAFT）、aor、KKML 的設計，自行定義 JSON；不直接複製授權未明的程式碼。
3. 音源：第一版用 Karplus-Strong 自製合成；SanshinTangaa.sf2 授權待定，需聯絡作者。
4. 音高偵測：pitchy（0BSD）。
5. 五線譜：OSMD（BSD-3-Clause）或 abcjs（MIT）；播放：Tone.js（MIT）。
