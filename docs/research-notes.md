> 本文件已於 2026-12-17 經 Bruce 確認，作為規格依據保留。
> 同日追加決定（公開 repo、MIT、部署方式、「合」＝ C3）寫在 [PRD.md](./PRD.md)、[SDD.md](./SDD.md)、[open-questions.md](./open-questions.md)，不回溯改寫這份研究紀錄。

# 研究筆記（research-notes）

- 專案：沖繩三線（三線琴）線上編曲彈奏網站
- 版本：v0（初稿，供 PRD v0 參考）
- 日期：2026-12-17（台北時間）
- 原則：只記錄查得到的資料並附來源；查不到的寫「待定」。blog／教室網站的內容只作參考，正式規格建議再請懂三線的人確認。
- 既有專案與函式庫的授權評估另見 [existing-projects.md](./existing-projects.md)。

---

## 1. 工工四記譜規則

### 1.1 基本概念
- 工工四是琉球（沖繩）傳統記譜法，用漢字表示三線左手按弦的「位置」（勘所），不是絕對音高；同一個字在不同調子（調弦）下實際音高不同。（來源：https://en.wikipedia.org/wiki/Kunkunshi ；https://shimakaji.com/user_data/sanshin_05_6.php ；https://grain-kouenji.jp/sanshin_kunkunshi/ ）
- 讀法：直書，由上往下、由右往左。（來源：https://phy-development.github.io/software/kunkunshi-editor/ ；https://grain-kouenji.jp/sanshin_kunkunshi/ ；https://shimakaji.com/user_data/sanshin_05_6.php ）
- 譜面是格子狀表格，常見為每頁 12 欄 × 每欄 12 格（最後一頁可不足）；也可以在兩格之間寫一個字，表示較短的音。（來源：https://phy-development.github.io/software/kunkunshi-editor/ ）
- 「1 マスが一拍」（一格為一拍）；「○」是休符。（來源：https://shimakaji.com/user_data/sanshin_05_6.php ）
- 工工四的節奏表記比五線譜簡略，常需配合歌詞或唱法來掌握節奏。（來源：https://grain-kouenji.jp/sanshin_kunkunshi/ ）
- 表記方式會因工工四版本或流派（古典）而不同。（來源：https://shimakaji.com/user_data/sanshin_05_6.php ）
- 左手按弦只用食指、中指、小指，不用無名指。（來源：https://shimakaji.com/user_data/sanshin_05_6.php ）

### 1.2 譜字與按弦位置（本調子，男弦＝C 的情況）

| 弦 | 開放弦 | 食指 | 中指 | 小指 | 更高位置 | |
|---|---|---|---|---|---|---|
| 男弦（低音弦） | 合（Do） | 乙（Re） | 老（Mi） | 下老（Fa） | | |
| 中弦 | 四（Fa） | 上（So） | 中（La） | 尺（Ti♭） | 尺♯（Ti） | 下尺（Do） |
| 女弦（高音弦） | 工（Do） | 五（Re） | 六（Mi） | 七（Fa） | 八（So） | 九（La） |

- 只出現在聲樂譜的字：才（So）、汎／凡（La）、勺（Ti）。（來源：https://en.wikipedia.org/wiki/Kunkunshi ）
- 同樣的對照也見於 https://github.com/tomu-ai963/kunkunshi-player 的 README（本調子 C3–F3–C4）。
- threedaymonk/kunkunshi 的程式以半音計算位置，三條弦依序為：
  - 男弦：合, (空), 乙, (空), 老, 下老
  - 中弦：四, (空), 上, (空), 中, 尺, (空), 下尺
  - 女弦：工, (空), 五, (空), 六, 七, (空), 八, (空), 九
  - 高八度位置在前面加「亻」（人偏），例如 亿、仩。（來源：https://github.com/threedaymonk/kunkunshi/blob/master/src/pitch-adder.js ；https://github.com/threedaymonk/kunkunshi/blob/master/doc/mnemonics.md ）
- 高八度的另一種寫法：用「イ」前綴，例如 イ工、イ合、イ五；threedaymonk/kunkunshi-symbols 的 SVG 符號表列出 ｲ合、ｲ乙、ｲ老、ｲ四、ｲ上、ｲ尺、ｲ工、ｲ五，以及 ﾛ上、ﾛ中、ﾛ尺、ﾛ五。（來源：https://github.com/threedaymonk/kunkunshi-symbols ；https://github.com/totochan215/kunkunshi_tools ）
- 「尺」的位置有高低之分：低尺比中弦開放弦高 5 個半音，高尺高 6 個半音。沖繩本島民謠的尺有時偏高，八重山民謠則不同；有些曲子的尺、七位置會偏高。（來源：https://github.com/threedaymonk/kunkunshi/blob/master/doc/aor.md ；https://shimakaji.com/user_data/sanshin_05_6.php ）
- 三下げ、二揚げ時，「七」的位置會移到高尺的位置（17.3 cm）。（來源：https://support.arakaki34.com/%e5%8f%96%e3%82%8a%e6%89%b1%e3%81%84/%e8%aa%bf%e5%ad%90%e3%81%ab%e3%81%a4%e3%81%84%e3%81%a6/ ）

### 1.3 常見調弦（調子／ちんだみ）

| 調子 | 男弦–中弦 | 中弦–女弦 | 以男弦為 Do 時 | 來源 |
|---|---|---|---|---|
| 本調子 | 4 度 | 5 度 | ド・ファ・ド | arakaki34、grain-kouenji |
| 二揚げ（二上がり） | 5 度 | 4 度 | ド・ソ・ド（本調子中弦升全音） | arakaki34、grain-kouenji |
| 三下げ（三下がり） | 4 度 | 4 度 | ド・ファ・シ♭（本調子女弦降全音） | arakaki34、grain-kouenji |
| 一・二揚げ | 與三下げ是同一種調弦 | | 從本調子把男弦、中弦各升全音 | arakaki34 |
| 一揚げ | 特殊調弦 | | 例：4 の高さ時 男弦 E♭・中弦 F・女弦 C；曲子很少，多見於八重山民謠 | arakaki34 |

- 來源：https://support.arakaki34.com/%e5%8f%96%e3%82%8a%e6%89%b1%e3%81%84/%e8%aa%bf%e5%ad%90%e3%81%ab%e3%81%a4%e3%81%84%e3%81%a6/ ；https://grain-kouenji.jp/okinawa-sanshin_tuning/
- 絕對音高沒有唯一標準：Mikuni うちなぁ 的ちんだみ表列出本調子多組高度，例如 D–G–D、C♯–F♯–C♯、C–F–C、B–E–B、B♭–E♭–B♭、A–D–A（來源：https://mikuni-uchina.blogspot.com/p/chindami.html ）。商業 App Kunkunshi Editor 也說明本調子可選 A2♯–D3♯–A3♯、B2–E3–B3、C3–F3–C4 等（來源：https://phy-development.github.io/software/kunkunshi-editor/ ）。
- 「四の高さ（C,F,C）」是常見說法（來源：https://shimakaji.com/user_data/sanshin_05_6.php ）。
- threedaymonk/kunkunshi 的 kks 格式只定義 h（本調子）、2a（二揚げ）、3s（三下げ）三種（來源：https://github.com/threedaymonk/kunkunshi/blob/master/doc/kks.md ）。
- 基準頻率一般用 440 Hz（來源：https://grain-kouenji.jp/okinawa-sanshin_tuning/ ）。

### 1.4 節拍、休止、裝飾音與其他記號
- 一格一拍；格與格之間的字表示半拍（「五分（1/2拍）」）。（來源：https://shimakaji.com/user_data/sanshin_05_6.php ；https://support.arakaki34.com/...掛音について ）
- 休符：○。（來源：https://shimakaji.com/user_data/sanshin_05_6.php ）
- 掛音（カキウトゥ）：譜上有「¬」記號時，由下往上撥弦（upstroke），常出現在半拍位置。（來源：https://support.arakaki34.com/%e4%b8%89%e7%b7%9a%e3%82%92%e5%bc%be%e3%81%84%e3%81%a6%e3%81%bf%e3%82%88%e3%81%86/%e6%8e%9b%e9%9f%b3%e3%81%ab%e3%81%a4%e3%81%84%e3%81%a6/ ）
- 打音（うち音）等裝飾音：存在，但各記號的詳細寫法「待定」，需要對照教本。（來源：同上一頁提到「打音について」相關頁）
- 反覆：用箭頭表示起點與返回點；aor 格式用 `->`、`<-` 表示。（來源：https://github.com/threedaymonk/kunkunshi/blob/master/doc/aor.md ）
- 和弦：同時彈兩、三條弦，aor 用 `[4 5]` 表示。（來源：同上）
- 延長：kunkunshi-player 用「ー」表示延長前一個音。（來源：https://github.com/tomu-ai963/kunkunshi-player ）—— 這是該專案自訂的文字寫法，傳統譜面的延長寫法「待定」。
- 歌詞寫在譜字旁；有些工工四會附聲樂譜。（來源：https://phy-development.github.io/software/kunkunshi-editor/ ；https://shimakaji.com/user_data/sanshin_05_6.php ）

---

## 2. 三線音域與按弦位置（給「畫面顯示按弦位置」）

- 本調子、男弦＝C3 時，最低音為男弦開放弦「合」（C3），最高的基本位置為女弦「九」（A4），共 21 個半音；再往上有イ／亻 高八度位置。（推算自上面 1.2 的對照表；C3–F3–C4 取自 https://github.com/tomu-ai963/kunkunshi-player ）
- 按弦位置的實際距離會因棹的長度、型式、手指粗細而不同，只能當作參考。（來源：https://shimakaji.com/user_data/sanshin_05_6.php ；https://github.com/tomu-ai963/kunkunshi-player 也說明勘所位置是依平均律計算的參考值）
- 建議畫面模型：三條弦 × 各位置，用「半音數 → 距山口（歌口）的相對位置」以平均律比例計算，標示為「參考位置」。各位置對應哪一指，可參考 1.2 的表；高位置（八、九、下尺）需要移動手，商業 App 會把這類音標成紅色（來源：https://phy-development.github.io/software/kunkunshi-editor/ ）。

---

## 3. 可用的三線音源

| 來源 | 內容 | 授權 | 評估 |
|---|---|---|---|
| bunagaa SanshinTangaa.sf2（https://bunagaa.bitbucket.io/bunagaa_MuseScore3/SanshinTangaa.sf2 ） | SoundFont 2.01，約 0.92 MB，用 Polyphone 製作；內含 5 個取樣（樣本名 Shmi-1C3、Shmi-2F3、Shmi-3C4、Shmi-4E4、Shmi-5A#4，另有 L/R 版本）；備註「サンプルデタは５で構成」 | **待定**：資料夾內沒有授權檔，網站首頁沒有使用條款；檔案內版權欄寫「bunagaa urugai」 | 未取得作者同意前不要使用、不要放進 repo 或公開網站。取樣只有 5 個，其他音高需移位。 |
| Freesound「sanshintuning.mp3」（https://freesound.org/people/morgantj/sounds/59665/ ） | 19.8 秒，エイサー祭典現場調音錄音 | 頁面標示 Creative Commons Attribution（CC BY） | 不是單音取樣，不適合當播放音源。 |
| Freesound 三弦（sanxian） | 搜尋到的「三弦书」錄音為 CC BY-NC | CC BY-NC（不可商用） | 不是沖繩三線，且 NC 條款不適合公開網站，不採用。 |
| Sonica Instruments SANSHIN（https://sonica.jp/instruments/en/product/sanshin/ ） | 商業取樣音源 | 商業授權 | 付費，不符合「優先免費」。 |
| 自錄 | 請 Bruce 或同好錄製每個位置的單音 | 自製，權利歸錄製者 | 音色最真實；需要有三線和安靜環境。 |
| 物理建模合成（Karplus-Strong 撥弦演算法） | 程式即時產生撥弦聲 | 自行實作，無第三方素材 | 檔案小、可任意音高；音色只是近似。kunkunshi-player（MIT）目前就用 Karplus-Strong，並預留替換成取樣的結構（https://github.com/tomu-ai963/kunkunshi-player ）。 |

- 備註：我把 sf2 下載到 box 的研究資料夾 /workspace/sanshin/research/ 只為了讀取檔頭資訊，沒有放進任何公開位置。

---

## 4. 瀏覽器端音高偵測

- 麥克風：`getUserMedia()` 只能在安全環境（HTTPS、localhost、file://）使用；從最早支援版本看，Chrome 53、Firefox 36、Safari 11、iOS Safari 11。（來源：https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia ；版本資料取自 @mdn/browser-compat-data）
- 音訊擷取：`AnalyserNode` 支援度廣（Chrome 14、Firefox 25、Safari 6）；`AudioWorklet` 從 Chrome 66、Firefox 76、Safari 14.1、iOS Safari 14.5 起支援。（來源：@mdn/browser-compat-data，https://github.com/mdn/browser-compat-data ）
- 函式庫：
  - pitchy：McLeod Pitch Method（MPM），純 JavaScript，設計給調音器等即時用途，授權 0BSD。（來源：https://github.com/ianprime0509/pitchy ）
  - pitchfinder：npm 標示 GNU v3（GPL），散布時要注意 copyleft。（來源：https://www.npmjs.com/package/pitchfinder ）
  - ml5.js：含機器學習音高模型；LICENSE 為 ml5 自訂授權，要求遵守其 Code of Conduct，npm 仍標 MIT。（來源：https://github.com/ml5js/ml5-next-gen ）
- 延遲：實際延遲受裝置、瀏覽器、分析視窗長度影響，**待定**，需實機量測。
- 三線特有問題（撥弦音有豐富泛音、可能同時響其他弦、環境噪音）對偵測準確度的影響：**待定**，需實測。

---

## 5. 五線譜／簡譜轉工工四

- 輸入格式候選：
  - **MusicXML**：通用的樂譜交換格式，由 W3C Music Notation Community Group 維護（來源：https://w3c.github.io/musicxml/ ）。多數打譜軟體（MuseScore 等）可匯出。
  - **ABC notation**：文字格式，abcjs（MIT）可解析與顯示（來源：https://github.com/paulrosen/abcjs ）。
  - **簡譜文字**：沒有統一標準；可參考 numbered-musical-notation 專案（MIT）的文字格式，例如 `<key> C`、`1234567` 或 `cdefgab`、高八度加 `'`、低八度加 `,`、`0` 為休止符（來源：https://github.com/yupingso/numbered-musical-notation ）。我們可以自訂一個簡單的簡譜文字格式。
- 轉換核心：音高 → 依調子與調弦高度換算成「相對男弦開放弦的半音數」→ 對照 1.2 的位置表 → 得到譜字。同一個音可能有多個按法（例如本調子時下老、四、與某些位置同音），預設選擇規則**待定**。
- 移調：改「調弦高度」（例如四の高さ C–F–C 改成 D–G–D）或改調子。
- 超出音域：低於「合」或高於最高支援位置時的處理（提示、移八度、標紅）**待定**。
- 多聲部／和弦：第一版是否只取旋律聲部**待討論**。
- 樂譜 OCR（圖片／PDF 辨識）：有開源 OMR 專案，例如 homr（AGPL-3.0）、Mozart（Apache-2.0）（來源：https://github.com/liebharc/homr ；https://github.com/aashrafh/Mozart ），但準確度與伺服器負擔**待定**；建議列為待討論，不列入第一版。

---

## 6. 現成的工工四網站／軟體

詳見 [existing-projects.md](./existing-projects.md)。重點：
- threedaymonk/kunkunshi：aor 文字格式、kks JSON 交換格式（標示 DRAFT）、JS PEG 解析器、轉 LilyPond。**沒有 LICENSE 檔**，GitHub 顯示無授權；package.json 寫 ISC，但該檔的名稱與 repo 指向 aiotsu，疑似沿用。已封存（archived），最後推送 2022-02-12。
- threedaymonk/kunkunshi-symbols：工工四 SVG 字形，Unlicense（公有領域）。
- KunkunshiEditor（SourceForge）：Java SWT，頁面標示 MIT License，最後更新 2013-04-19；SVN 內沒有 LICENSE 檔。
- 商業／閉源參考：Kunkunshi Editor（Android，©2020）、工工四ポケット（Google Play，含廣告）、Portama（ポーたま，工工四編輯器與社群）、爆速工工四（免費 Web 應用）。只能參考功能，不可複製。

---

## 7. 版權相關

- 日本著作權保護期間原則為作者死後 70 年（2018-12-30 起延長）。（來源：https://www.bunka.go.jp/seisaku/chosakuken/hokaisei/kantaiheiyo_chosakuken/1411890.html ）
- 傳統民謠本身多為古曲，但**出版的工工四編曲、歌詞整理、錄音、字形字型**可能另有權利；每一首內建曲目都要個別確認。台灣著作權規定**待查**。
- 字型：Portama 使用的 kk4font 字型標示「Copyright (c) 2026, feava」，沒有明確授權，不應使用（此資訊轉引自 https://github.com/totochan215/kunkunshi_tools/blob/main/docs/portama-format.md ）。替代：threedaymonk/kunkunshi-symbols（Unlicense）或系統字型。
