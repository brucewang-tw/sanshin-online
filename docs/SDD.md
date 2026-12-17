# 沖繩三線線上編曲彈奏網站 — SDD v0.1（系統設計）

- 狀態：**已確認**（Bruce，2026-12-17），並含同日追加決定（公開 MIT、部署、合＝C3）
- 日期：2026-12-17（台北時間）
- 依據：[PRD.md](./PRD.md) v0.3
- 相關：[Spec.md](./Spec.md)、[existing-projects.md](./existing-projects.md)、[research-notes.md](./research-notes.md)
- 標記：「暫定，Bruce 可改」、「待定」。

---

## 1. 設計目標與限制

| 項目 | 內容 |
|---|---|
| 帳號 | 不設帳號（已決定） |
| 儲存 | 瀏覽器本機（IndexedDB 為主，設定可用 localStorage），可匯出／匯入檔案（已決定） |
| 音源 | 先用 Karplus-Strong 合成，之後換自錄取樣；音源可替換（已決定） |
| 裝置 | 桌機優先，平板也要順（已決定） |
| 調子 | 第一版只做本調子，預設 C3–F3–C4（合＝C3，已決定），可選其他絕對高度 |
| 轉譜輸入 | MusicXML ＋ 簡譜文字（已決定） |
| 伺服器 | ai-server（Debian VM，192.168.100.122，無 GPU），由小A 管理 |
| 麥克風 | 需要 HTTPS 或 localhost。第一版以 http 放在內網，音準頁要偵測非安全來源並說明；其餘功能在 http 下可用 |
| 成本 | 優先免費、可自架 |

---

## 2. 系統架構

### 2.1 總覽
建議採用**純前端靜態網站 ＋ 最小靜態伺服器**：

```
使用者瀏覽器
 ├─ UI（編輯器、譜面、指板、播放控制、轉譜、音準）
 ├─ 核心邏輯（資料模型、音高對照、轉譜、判定）
 ├─ Web Audio（合成／取樣播放）
 ├─ 麥克風 → 音高偵測（只在本機）
 └─ IndexedDB（譜、設定）
        ▲ 只下載靜態檔（HTML/JS/CSS/SVG/範例曲）
        │
 ai-server：nginx:alpine 容器，http://192.168.100.122:9091（HTTPS 之後再說）
```

理由：
- 不設帳號、不在伺服器存資料，沒有後端程式與資料庫的必要。
- 靜態網站部署簡單、攻擊面小、資源需求低，適合無 GPU、與其他服務共用的 ai-server。
- 轉譜、合成、音高偵測都能在瀏覽器完成。

### 2.2 不做伺服器端處理的項目
- 使用者的譜、麥克風音訊都不上傳。
- 不加第三方分析或追蹤（暫定，Bruce 可改）。

---

## 3. 模組切分

| 模組 | 職責 | 相依 |
|---|---|---|
| `model`（記譜資料模型） | 定義工工四文件結構、驗證、版本遷移、序列化／反序列化 | 無 |
| `theory`（音高對照） | 譜字 ↔ 弦與位置 ↔ 半音數 ↔ MIDI 音高；調弦高度換算；同音多按法選擇 | model |
| `storage`（本機儲存） | IndexedDB 讀寫、曲目清單、自動儲存、匯出／匯入檔案 | model |
| `editor`（編輯器） | 游標、輸入譜字、休符、半拍音、裝飾音、反覆、歌詞、復原／重做 | model、render |
| `render`（譜面渲染） | 以 SVG 繪製直書工工四（右→左）、高亮目前音符、標示轉譜問題 | model、theory |
| `glyphs`（字形） | 載入工工四 SVG 字形（含 イ 前綴、休符、記號） | — |
| `audio`（播放／合成） | 播放排程、速度、循環；音源介面 `SoundSource`；Karplus-Strong 實作；之後的取樣實作 | model、theory |
| `fretboard`（指板顯示） | 以 SVG 繪製三線棹、三條弦、按弦位置，同步高亮、指法標示 | theory |
| `transport`（播放同步） | 統一播放時鐘，通知 render 與 fretboard 目前位置 | audio |
| `convert`（轉譜） | MusicXML 解析、簡譜文字解析 → 中間表示（音高＋時值）→ 工工四；超出音域處理 | model、theory |
| `pitch`（音高偵測） | 取得麥克風、擷取音訊、偵測音高、穩定化、與目標音比較 | theory |
| `ui`（畫面與路由） | 畫面切換、工具列、對話框、觸控支援、語言文字 | 以上 |
| `samples`（內建範例曲） | 自製練習曲與已確認版權的曲目，附來源與授權紀錄 | model |

模組之間以資料模型溝通；`theory` 是唯一知道譜字與音高對照的地方，避免規則分散。

### 3.1 音源可替換設計
```
interface SoundSource {
  load(ctx: AudioContext): Promise<void>;
  play(midi: number, time: number, opts?: { articulation?: "down" | "up" | "hammer"; durationSec?: number }): void;
  stopAll(): void;
}
```
- `KarplusStrongSource`：第一版實作。
- `SampleSource`：之後加入，讀取自錄取樣與對照表（每個取樣對應的 MIDI 音高），缺少的音高以最接近的取樣移位播放。
- 播放排程只呼叫 `SoundSource`，換音源不需改其他模組。

---

## 4. 技術選型與理由

| 用途 | 選擇 | 授權 | 理由 |
|---|---|---|---|
| 語言 | TypeScript | — | 型別可保護資料模型 |
| 建置 | Vite（暫定，Bruce 可改） | MIT（已查 npm 套件 LICENSE，2026-12-17 實作時） | 開發伺服器與打包簡單，輸出靜態檔 |
| UI 框架 | 不使用框架，原生 TypeScript ＋ DOM（暫定，Bruce 可改） | — | 規模不大，減少相依 |
| 譜面／指板繪製 | SVG（自行撰寫） | — | 直書、縮放清晰，平板上不失真 |
| 工工四字形 | threedaymonk/kunkunshi-symbols | Unlicense | 含特殊字形與記號，公有領域 |
| 本機儲存 | IndexedDB（可用小型包裝庫，待選） | 待選 | 瀏覽器內建，容量比 localStorage 大 |
| 播放排程 | Web Audio API 原生（AudioContext 時鐘） | — | 需求單純；若之後需要更多功能再評估 Tone.js（MIT） |
| 合成 | 自製 Karplus-Strong | 自製 | 無素材授權問題 |
| MusicXML 解析 | 瀏覽器內建 DOMParser 自行解析需要的元素（暫定，Bruce 可改） | — | 只需音高、時值、聲部、調號，避免引入大型函式庫；若遇到困難再評估 OSMD（BSD-3-Clause） |
| .mxl（壓縮 MusicXML） | 暫定第一版不支援，提示使用者匯出未壓縮 .musicxml（暫定，Bruce 可改） | — | 省去解壓縮相依 |
| 簡譜文字解析 | 自行撰寫解析器 | 自製 | 語法簡單（見 Spec） |
| 音高偵測 | pitchy | 0BSD | McLeod Pitch Method，純 JS，適合即時 |
| 測試 | Vitest（單元，MIT）、Playwright（端對端，Apache-2.0）（皆暫定選型，授權已查） | 見左 | 前端常用，可在無頭瀏覽器測試 |
| 靜態伺服 | 官方 `nginx:alpine` 映像（已決定） | nginx 本體為 BSD-2-Clause | 只提供靜態檔，設定簡單 |

> 授權已在安裝前查過：Vite MIT、Vitest MIT、TypeScript Apache-2.0、Playwright Apache-2.0、pitchy 4.1.0 的發布版 LICENSE 為 MIT（規格撰寫時上游 main 標 0BSD，見 Spec 實作補充）、nginx BSD-2-Clause。沒有採用 GPL 或 AGPL。完整文字見 `THIRD_PARTY_LICENSES.md`。


---

## 5. 資料格式

### 5.1 設計原則
- 自訂 JSON 格式，**參考** threedaymonk/kunkunshi 的 aor／kks 設計概念，但**不複製其程式碼**（該 repo 沒有 LICENSE 檔）。
- 參考的概念：
  - 以「位置碼」表示譜字，而不是音高（工工四本身就是位置記譜）。
  - 時值以「一格」為單位的比例表示（1＝一格，0.5＝半格）。
  - 文件層級記錄 title、tuning、tempo。
  - 反覆用 mark／jump 表示。
  - 讀取時忽略不認得的欄位，方便向前相容。
- 我們自行擴充：格子（cell）結構以保留譜面位置、歌詞、裝飾音、轉譜警告、格式版本號。

### 5.2 儲存位置
- IndexedDB：曲目資料（每首一份文件）。
- localStorage：少量偏好設定（例如調弦高度預設、音量）（暫定，Bruce 可改）。

### 5.3 匯出／匯入
- 匯出：單一 JSON 檔，副檔名暫定 `.sks.json`（暫定，Bruce 可改）。
- 匯入：驗證格式與版本，錯誤時提示，不覆蓋原有曲目（以新曲目加入）。
- 詳細 schema 見 Spec.md。

---

## 6. 部署設計

> 這是 Bruce 於 2026-12-17 追加決定的第一版部署方式。這次實作**不連線** ai-server，只把設定與說明放進 repo。

### 6.1 ai-server 上的做法
對齊既有 origami-kids 容器：用 compose 起官方映像，不把網站檔烤進映像，目錄唯讀掛載。

| 項目 | 決定 |
|---|---|
| 主機 | ai-server（Debian VM，192.168.100.122，無 GPU），由小A 管理 |
| 執行方式 | Docker Compose 啟動 `nginx:alpine`，容器內聽 80 |
| 宿主 port | **9091**，只綁內網 IP：`192.168.100.122:9091:80` |
| 協定 | **只用 http**。HTTPS、反向代理、對外網域之後再說 |
| 檔案 | 建置產物 `dist/` 唯讀掛載到 `/usr/share/nginx/html` |
| 網址 | `http://192.168.100.122:9091` |
| 更新 | 重新 `npm run build`，換上新的 `dist/`，再重啟容器 |
| 日誌 | 容器預設日誌；不記錄使用者的譜或麥克風內容 |
| 設定檔 | `deploy/docker-compose.yml`、`deploy/nginx.conf`，步驟見 [DEPLOY.md](./DEPLOY.md) |

麥克風：瀏覽器只在安全來源（HTTPS、localhost）允許 `getUserMedia`。用上面的 http 網址打開時，音準檢查不能用。介面要偵測 `isSecureContext === false`，在音準檢查頁顯示說明並停用麥克風按鈕。編曲、播放、轉譜、指板不受影響。本機開發用 localhost，可以測麥克風。

### 6.2 HTTPS（之後）
第一版不做。之後若要讓區網上的學習者使用麥克風，仍可從下列方案挑選，並可能要請小A 配合：

| 方案 | 說明 |
|---|---|
| A. localhost | 只給開發。現在已可用 |
| B. 區網 HTTPS＋自簽憑證或內部 CA | 每台裝置要信任憑證 |
| C. 反向代理＋公開網域＋ Let's Encrypt | 需要網域與對外 port |
| D. Cloudflare Tunnel | 不必開 port，流量經過第三方 |

目前採用的是「內網 http」，不是上表的正式公開方案。

### 6.3 部署流程
1. 在有 Node.js 的機器執行 `npm ci` 與 `npm run build`，得到 `dist/`。
2. 把 repo（至少 `dist/` 與 `deploy/`）放到 ai-server。
3. 在 `deploy/` 執行 `docker compose up -d`。
4. 用瀏覽器打開 `http://192.168.100.122:9091`，確認編曲與播放；音準頁應出現「非安全連線、麥克風不可用」的說明。
5. HTTPS 上線前，不把麥克風功能當成區網可用。

## 7. 測試策略

| 層級 | 內容 |
|---|---|
| 單元測試 | 資料模型驗證與遷移、譜字↔音高對照、調弦高度換算、同音多按法、簡譜文字解析、MusicXML 解析、時值轉格子、超出音域處理、音準判定邏輯 |
| 整合測試 | 編輯 → 儲存 → 重新載入；匯出 → 匯入；轉譜 → 編輯器 |
| 端對端測試 | 在桌機與平板尺寸的瀏覽器視窗操作主要流程 |
| 音訊測試 | 合成音高以離線渲染後分析頻率驗證；播放與高亮同步以錄影或時間戳比對（方法待定） |
| 麥克風測試 | 用預錄的自製三線單音檔或合成音當輸入，測試偵測；再以實機人工測試（需 HTTPS） |
| 相容性 | 桌機 Chrome、Edge、Firefox、Safari；iPad Safari（清單暫定，Bruce 可改） |
| 版權檢查 | 確認 repo 內素材只有自製、公版或開放授權，並附授權聲明 |
| 驗收 | 依 Spec.md 的驗收測試案例逐項檢查 |

---

## 8. 採用的既有專案與授權

以 [existing-projects.md](./existing-projects.md) 為基礎。授權以 2026-12-17 查到的 LICENSE 檔、package.json 或頁面聲明為準。

### 8.1 採用或參考

| 名稱 | 網址 | 授權 | 用途 | 採用方式 |
|---|---|---|---|---|
| threedaymonk/kunkunshi-symbols | https://github.com/threedaymonk/kunkunshi-symbols | Unlicense（公有領域） | 工工四字形、休符、裝飾音記號 SVG | **採用**：放入 `glyphs`，保留來源說明 |
| pitchy | https://github.com/ianprime0509/pitchy | 已發布 4.1.0 為 MIT（撰寫規格時 main 分支的 LICENSE 為 0BSD，兩者都不是 GPL） | 麥克風音高偵測 | **採用** npm 4.1.0，保留該版本授權文字 |
| threedaymonk/kunkunshi | https://github.com/threedaymonk/kunkunshi | 待定（無 LICENSE 檔；package.json 的 ISC 疑似沿用自 aiotsu） | aor／kks 資料格式設計概念 | **只參考概念**，不複製程式碼、文法或範例曲 |
| kunkunshi_tools（KKML） | https://github.com/totochan215/kunkunshi_tools | 待定（無 LICENSE 檔） | 文字格式、裝飾音、歌詞設計參考 | **只參考概念** |
| KunkunshiEditor（SourceForge） | https://sourceforge.net/projects/kunkunshi/ | 專案頁標示 MIT；原始碼內無 LICENSE 檔 | 舊式 Java 編輯器 | **參考**，不使用程式碼 |
| 工工四 Maker | https://github.com/gabriel-matsuda/kunkunshi-maker | MIT | 瀏覽器工工四編輯器互動參考 | **參考**；若日後重用程式碼須保留 MIT 聲明 |
| 工工四プレイヤー | https://github.com/tomu-ai963/kunkunshi-player | MIT | 播放、指板、Karplus-Strong 結構參考 | **參考**；若日後重用程式碼須保留 MIT 聲明 |
| numbered-musical-notation | https://github.com/yupingso/numbered-musical-notation | MIT | 簡譜文字格式設計參考 | **參考**概念，自訂語法 |
| OpenSheetMusicDisplay | https://github.com/opensheetmusicdisplay/opensheetmusicdisplay | BSD-3-Clause | MusicXML 顯示／解析 | **備選**：自行解析不足時再評估 |
| abcjs | https://github.com/paulrosen/abcjs | MIT | ABC 顯示 | 第一版不需要（不支援 ABC） |
| Tone.js | https://github.com/Tonejs/Tone.js | MIT | 播放排程 | **備選** |
| MusicXML 規格 | https://w3c.github.io/musicxml/ | 規格文件 | MusicXML 匯入規則依據 | 參考規格 |
| Kunkunshi Editor（商業）、工工四ポケット、Portama、爆速工工四 | 見 existing-projects.md | 閉源／待定 | 功能參考 | **只參考功能，不複製** |

之後如加入自錄取樣，取樣須為自製，並記錄錄製者與授權。

### 8.2 不採用

| 名稱 | 網址 | 授權 | 不採用原因 |
|---|---|---|---|
| bunagaa SanshinTangaa.sf2 | https://bunagaa.bitbucket.io/bunagaa_MuseScore3/SanshinTangaa.sf2 | 待定 | 授權不明；且已決定先用合成、之後換自錄 |
| kicks | https://github.com/simoncolston/kicks | GPL-2.0 | Java 桌面程式；GPL 會限制授權選擇 |
| pitchfinder | https://www.npmjs.com/package/pitchfinder | GNU v3 | GPL；已有 0BSD 的 pitchy |
| ml5.js | https://github.com/ml5js/ml5-next-gen | ml5 自訂授權（需遵守 Code of Conduct） | 需載入模型，授權條件較多 |
| musicxml-interfaces | https://www.npmjs.com/package/musicxml-interfaces | AGPL-3.0 | AGPL 對網路服務有額外義務 |
| soundfont-player | https://github.com/danigb/soundfont-player | MIT | 已封存；第一版不用 SoundFont |
| js-synthesizer／SpessaSynth | https://github.com/jet2jet/js-synthesizer ；https://github.com/spessasus/spessasynth_lib | BSD-3-Clause／Apache-2.0 | 用於播放 SoundFont，目前沒有授權明確的三線 SoundFont |
| Verovio | https://github.com/rism-digital/verovio | LGPL-3.0 | 第一版不需完整樂譜排版；LGPL 打包需注意 |
| Portama 字型 kk4font | https://www.portama.com/ | 無明確授權（轉引自 kunkunshi_tools 文件） | 授權不明 |
| ponlawat-w/kunkunsi-app | https://github.com/ponlawat-w/kunkunsi-app | 待定（無 LICENSE 檔） | 授權不明 |
| Freesound 三線／三弦錄音 | 見 existing-projects.md | CC BY／CC BY-NC | 非單音取樣，或不可商用 |

---

## 9. 安全與隱私
- 麥克風音訊只在本機處理，不錄音、不上傳（暫定，Bruce 可改）。
- 匯入檔案只在本機解析，限制檔案大小（上限待定），並驗證格式。
- 顯示使用者輸入的曲名、歌詞時，避免直接插入 HTML（防止 XSS）。
- secrets 不放進 repo。

## 10. 待定事項
- HTTPS 與對外公開要選 6.2 的哪一案，以及是否請小A 配合。ai-server 是否已安裝 Docker，由實際部署時確認；這次不連線。
- 效能目標數字。
- 宿主 port 9091、綁定 192.168.100.122、只用 http：已決定。
- Vite、Vitest、Playwright、TypeScript、pitchy、nginx 的授權：已確認，見第 4 節。
