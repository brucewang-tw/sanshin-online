# 沖繩三線・工工四（sanshin-online）

公開的線上工具，讓三線學習者用工工四編曲、聽合成的三線聲音、看按弦位置、把簡譜或 MusicXML 轉成工工四，並在安全連線下用麥克風看音準。

授權：MIT。著作權人 Bruce Wang（brucewang-tw），2026。見 [LICENSE](./LICENSE)。

規格（Bruce 於 2026-12-17 確認）：

- [產品需求](docs/PRD.md)
- [系統設計](docs/SDD.md)
- [實作規格](docs/Spec.md)
- [待決問題](docs/open-questions.md)
- [部署](docs/DEPLOY.md)

第一版部署在內網的 http，麥克風只有在 HTTPS 或 localhost 才能用。說明見部署文件。第三方授權見 [THIRD_PARTY_LICENSES.md](./THIRD_PARTY_LICENSES.md)。

## 在自己的電腦開發

需要 Node.js 20 以上。

```bash
npm ci
npm run dev
```

瀏覽器打開 `http://localhost:5173`。這個網址可以測麥克風。

```bash
npm test          # 單元測試
npm run test:e2e  # 瀏覽器測試（第一次會下載 Chromium）
npm run build     # 型別檢查並產生 dist/
```

部署到 ai-server 的步驟在 [docs/DEPLOY.md](docs/DEPLOY.md)。
