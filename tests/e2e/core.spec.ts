import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { midiToFrequency } from "../../src/theory/pitch";

test("可以輸入譜字、半拍、休符、掛音，重新整理後還在", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "新增曲目" }).click();
  await page.locator("button[data-position='ai']").click();
  await page.locator("button[data-position='otsu']").click();
  await page.locator("button[data-position='ro']").click();
  await expect(page.locator("[data-col='0'][data-cell='0']")).toHaveAttribute("data-main", "合");
  await expect(page.locator("[data-col='0'][data-cell='1']")).toHaveAttribute("data-main", "乙");
  await expect(page.locator("[data-col='0'][data-cell='2']")).toHaveAttribute("data-main", "老");

  await page.locator("[data-col='0'][data-cell='1']").click();
  await page.locator("[data-action='half']").click();
  await page.locator("button[data-position='kou']").click();
  await expect(page.locator("[data-col='0'][data-cell='1']")).toHaveAttribute("data-half", "工");

  await page.locator("[data-col='0'][data-cell='3']").click();
  await page.locator("[data-action='rest']").click();
  await expect(page.locator("[data-col='0'][data-cell='3']")).toHaveAttribute("data-main", "○");

  await page.locator("[data-col='0'][data-cell='0']").click();
  await page.locator("[data-action='kake']").click();
  await expect(page.locator("[data-col='0'][data-cell='0']")).toHaveAttribute("data-articulation", "kake");

  await page.locator("[data-col='0'][data-cell='2']").click();
  await page.locator("[data-action='uchi']").click();
  await expect(page.locator("[data-col='0'][data-cell='2']")).toHaveAttribute("data-articulation", "uchi");
  await page.locator("#mark-name").fill("A");
  await page.locator("[data-action='mark']").click();
  await page.locator("[data-col='0'][data-cell='4']").click();
  await page.locator("[data-action='jump']").click();
  await expect(page.locator("[data-col='0'][data-cell='2']")).toHaveAttribute("data-mark", "A");
  await expect(page.locator("[data-col='0'][data-cell='4']")).toHaveAttribute("data-jump", "A");

  await expect(page.locator("#save-status")).toHaveText("已儲存");
  await page.reload();
  await page.getByRole("button", { name: "回曲目" }).click();
  await page.locator("[data-open]").click();
  await expect(page.locator("[data-col='0'][data-cell='0']")).toHaveAttribute("data-main", "合");
  await expect(page.locator("[data-col='0'][data-cell='1']")).toHaveAttribute("data-half", "工");
  await expect(page.locator("[data-col='0'][data-cell='3']")).toHaveAttribute("data-main", "○");
});

test("匯出後刪除再匯入，內容一樣；壞檔不會寫入", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "新增曲目" }).click();
  await page.locator("#title-input").fill("往返測試");
  await page.locator("button[data-position='yon']").click();
  await expect(page.locator("#save-status")).toHaveText("已儲存");
  const downloadPromise = page.waitForEvent("download");
  await page.locator("[data-action='export']").click();
  const download = await downloadPromise;
  const saved = await download.path();
  expect(saved).toBeTruthy();
  const exported = {
    name: download.suggestedFilename(),
    mimeType: "application/json",
    buffer: await readFile(saved!),
  };

  await page.locator("[data-nav='library']").click();
  await page.locator("[data-delete]").click();
  await page.locator("#confirm-ok").click();
  await expect(page.locator("[data-open]")).toHaveCount(0);

  await page.locator("#import-file").setInputFiles(exported);
  await expect(page.locator("[data-col='0'][data-cell='0']")).toHaveAttribute("data-main", "四");

  await page.locator("[data-nav='library']").click();
  await page.locator("#import-file").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ hello: 1 })),
  });
  await expect(page.locator("#banner")).toContainText("sanshin-online-score");
  await expect(page.locator("[data-id]")).toHaveCount(1);
});

test("指板位置與播放高亮", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "新增曲目" }).click();
  await page.locator("button[data-position='ai']").click();
  await page.locator("button[data-position='yon']").click();
  await page.locator("button[data-position='kou']").click();
  await page.locator("[data-col='0'][data-cell='0']").click();
  await expect(page.locator("#fret-host [data-active='1']")).toHaveAttribute("data-position", "ai");
  await expect(page.locator("#fret-host [data-active='1']")).toHaveAttribute("data-string", "0");
  await expect(page.locator("#fret-host [data-active='1']")).toHaveAttribute("data-fret", "0");
  await page.locator("[data-col='0'][data-cell='1']").click();
  await expect(page.locator("#fret-host [data-active='1']")).toHaveAttribute("data-position", "yon");
  await page.locator("[data-col='0'][data-cell='2']").click();
  await expect(page.locator("#fret-host [data-active='1']")).toHaveAttribute("data-string", "2");

  await page.locator("[data-nav='play']").click();
  await page.locator("[data-action='play']").click();
  await expect(page.locator(".cell.is-playing")).toBeVisible();
});

test("簡譜、MusicXML、超出音域與改按法", async ({ page }) => {
  await page.goto("/#/convert");
  await page.locator("#jianpu").fill("1=C 4/4\n1 1 5 5 | 6 6 5 - | 4 4 3 3 | 2 2 1 - |\n");
  await page.locator("[data-action='convert']").click();
  await expect(page.locator("#preview-host [data-main='工']").first()).toBeVisible();
  await expect(page.locator("#preview-host [data-main='八']").first()).toBeVisible();

  await page.locator("#musicxml-file").setInputFiles("tests/fixtures/range.musicxml");
  await expect(page.locator("#convert-part")).toBeVisible();
  await page.locator("[data-action='convert-xml']").click();
  await expect(page.locator("#issues")).toContainText("低於");
  await expect(page.locator("#preview-host")).toContainText("A2");

  await page.locator("#auto-octave").check();
  await page.locator("[data-action='convert-xml']").click();
  await expect(page.locator("#preview-host [data-main='中']").first()).toBeVisible();

  await page.locator("#jianpu").fill("1=C\n4,");
  await page.locator("#auto-octave").uncheck();
  await page.locator("[data-action='convert']").click();
  await page.locator("[data-action='adopt']").click();
  await expect(page.locator("[data-main='四']").first()).toBeVisible();
  await page.locator("[data-action='use-alt'][data-position='shitaro']").click();
  await expect(page.locator("[data-main='下老']").first()).toBeVisible();
});

test("音準頁在 localhost 可接收假音高，而且沒有送出音訊", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") posts.push(request.url());
  });
  await page.goto("/?e2e=1");
  await page.locator("[data-sample='scale']").click();
  await page.locator("[data-nav='pitch']").click();
  await expect(page.locator("#mic-blocked")).toHaveCount(0);
  await expect(page.locator("#mic-button")).toBeEnabled();

  const c4 = midiToFrequency(60);
  await page.evaluate((frequency) => {
    const hooks = window as unknown as { __feedPitch?: (frame: { frequency: number | null; clarity: number; rms: number }) => void };
    hooks.__feedPitch?.({ frequency, clarity: 0.98, rms: 0.2 });
  }, c4);
  await expect(page.locator("#pitch-readout")).toHaveText("C4");
  await expect(page.locator("#pitch-status")).toContainText("準");

  await page.locator("[data-mode='follow']").click();
  const sharp = midiToFrequency(48.5);
  await page.evaluate((frequency) => {
    const hooks = window as unknown as { __feedPitch?: (frame: { frequency: number | null; clarity: number; rms: number }) => void };
    hooks.__feedPitch?.({ frequency: null, clarity: 0, rms: 0 });
    hooks.__feedPitch?.({ frequency, clarity: 0.98, rms: 0.3 });
  }, sharp);
  await expect(page.locator("#pitch-status")).toContainText("偏高");
  expect(posts).toEqual([]);
});

test("平板寬度可以點譜字並播放", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1100 });
  await page.goto("/");
  await page.getByRole("button", { name: "新增曲目" }).click();
  await page.locator("button[data-position='ai']").click();
  await expect(page.locator("[data-main='合']").first()).toBeVisible();
  await page.locator("[data-nav='play']").click();
  await page.locator("[data-action='play']").click();
  await expect(page.locator(".cell.is-playing")).toBeVisible();
});
