# 部署到 ai-server

第一版只用 http，放在內網。這份說明對齊既有的 origami-kids 容器：官方 `nginx:alpine`、compose 綁定內網 IP、網站資料夾唯讀掛載。不要把打包結果烤進映像檔。

網站已在 ai-server 上線，目錄是 `~/sanshin-online/`。

## 位置

| 項目 | 值 |
|---|---|
| 主機 | ai-server，`192.168.100.122` |
| 網址 | `http://192.168.100.122:9091` |
| 目錄 | `~/sanshin-online/`，裡面有 `dist/`、`deploy/`，以及 `DEPLOYED_COMMIT` |
| 上線紀錄 | `~/sanshin-online/DEPLOYED_COMMIT` 寫著目前上線的 commit。現在是 `4a42ec5` |
| 容器 | `nginx:alpine`，容器內 port 80 |
| 宿主 | 只綁 `192.168.100.122:9091` |
| 檔案 | `dist/` 掛到 `/usr/share/nginx/html`，唯讀 |

麥克風在這個 http 網址上不能用。音準頁會說明原因。編曲、播放、轉譜、指板可以。要測麥克風，請在開發機開 `http://localhost:5173`。HTTPS 之後再做。

## 步驟

在有 Node.js 20 以上的機器（不必是 ai-server）：

```bash
npm ci
npm test
npm run test:e2e
npm run build
```

`npm run build` 會產生 `dist/`。放到 ai-server 的 `~/sanshin-online/`，讓這個目錄裡有 `dist/` 和 `deploy/`，然後：

```bash
cd ~/sanshin-online/deploy
docker compose up -d
```

把上線的 commit 寫進 `~/sanshin-online/DEPLOYED_COMMIT`，一行一個完整 SHA。瀏覽器打開 `http://192.168.100.122:9091`。

更新時重新 build，換上新的 `dist/`，改寫 `DEPLOYED_COMMIT`，再執行：

```bash
cd ~/sanshin-online/deploy
docker compose up -d
```

compose 專案名稱與容器名稱都是 `sanshin-online`，不會跟著 `deploy` 資料夾命名。日誌用 Docker 預設的，裡面不該有譜的內容或麥克風音訊。

## 注意

- compose 寫死 `192.168.100.122`。不在這台機器上執行時，Docker 會因為綁不到這個位址而失敗。這是預期的。
- 不要把憑證、金鑰或其他 secret 放進這個 repo。
- 若以後要讓區網使用者用麥克風，需要 HTTPS。做法見 [SDD.md](./SDD.md) 第 6.2 節，可能要請小A 配合。
