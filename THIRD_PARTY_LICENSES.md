# 第三方授權

本專案本身是 MIT，見根目錄 `LICENSE`。著作權人 Bruce Wang（brucewang-tw），2026。

下面是第一版實際用到的第三方。安裝前查過授權，沒有使用 GPL 或 AGPL。

## 執行時相依

### pitchy 4.1.0

- 網址：https://github.com/ianprime0509/pitchy
- 用途：麥克風音高偵測
- 授權：npm 已發布的 4.1.0（git 標籤 `v4.1.0`）為 **MIT**
- 規格撰寫時，上游 `main` 分支的 LICENSE 內文是 0BSD。第一版安裝的是已發布的 4.1.0，以該版本的 MIT 全文為準。兩者都不是 copyleft。

```
MIT License

Copyright (c) 2018-2021 Ian Johnson

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 字形

### threedaymonk/kunkunshi-symbols

- 網址：https://github.com/threedaymonk/kunkunshi-symbols
- 用途：工工四 SVG 字形
- 授權：Unlicense（公有領域）
- 檔案：`public/glyphs/`，授權全文在 `public/glyphs/UNLICENSE`
- 沒有修改路徑。沒有使用聲樂用的才、凡、勺。

## 開發與建置

| 套件 | 用途 | 授權 |
|---|---|---|
| TypeScript | 型別檢查 | Apache-2.0 |
| Vite | 開發伺服器與打包 | MIT |
| Vitest | 單元測試 | MIT |
| Playwright（`@playwright/test`） | 端對端測試 | Apache-2.0 |

這些只在開發時使用，不會被送到使用者的瀏覽器（Playwright、Vitest、TypeScript）。Vite 打包出來的是本專案的程式與 pitchy。

## 部署用的容器

`nginx:alpine` 官方映像。nginx 本體是 BSD-2-Clause。映像只在 ai-server 上執行，不放進這個 git repo。

## 明確沒有使用

- threedaymonk/kunkunshi 的程式、文法與範例曲（沒有 LICENSE）
- GPL／AGPL 套件（pitchfinder、musicxml-interfaces、kicks 等）
- 授權不明的音源與字型（SanshinTangaa.sf2、kk4font）
- 任何有版權疑慮的樂譜
