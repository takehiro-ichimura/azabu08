---
name: update-kpi-dashboard
description: 08同窓会のKPIダッシュボード（claude.ai の Dashboard アーティファクト）を更新する。「GA更新して」「ダッシュボード更新」「KPI更新」「目標を変えて」「費用を変えて」などで使う。GAの数字を画面から取り直して反映する手順と、目標・費用など設定値の変え方をまとめている。
---

# 08同窓会 KPIダッシュボードの更新

ダッシュボード: https://claude.ai/artifact/4iNkBxvyZpt9G9vBsKjMUC （Dashboard 型のアーティファクト）

中身はすべてダッシュボードのストアのドキュメントで、`ArtifactData` ツールで読み書きする。`file_path` で Artifact を publish し直してはいけない（型のファイルを壊す）。書く前に必ず `get` して、返ってきた `version` を `if_version` に渡す。

## データの出どころ

| dataset id | 中身 | 更新のしかた |
|---|---|---|
| `responses` | 参加申込フォームの回答シート（Google Drive コネクタ `read_file_content`、fileId `1H_9JpNPDs7EvstUu1gX36JenQ4BPp6DQfSui9QxVuvk`） | ライブ。開くたびに読み直すので作業不要 |
| `ga` | GAのイベント別の回数とUU（ファネル・ボタン注記に使用） | GA画面から転記した JSON ファイル |
| `ga_daily` | GAの日別UU・新規UU・PV（日別の動きグラフに使用） | GA画面から転記した JSON ファイル |

計算（`dash.calc`）: `summary`（人数・会費・目標まで）、`daily`（日別累計）、`funnel`（ファネル）。ページは `files/index.html`。

## GAの数字を更新する（毎朝の更新でいっしょにやる）

GAの数字は、Apps Script（このフォルダの `ga-export.gs`。スプレッドシートの拡張機能に入れてあり、毎朝5〜6時に動く）が、スプレッドシート「08同窓会 GAデータ」（Google Drive コネクタ `read_file_content`、fileId `1PtYx_cpWQYtGEW98AJylDPNqdth-kteZYPZT2feHowI`）に書き出している。

- `ga` シート: `event, count, users`（10/1〜今日の合計）→ `ga.json` の `[{"event","count","users"}, …]`
- `ga_daily` シート: `date, users, new_users, views, form_bottom, form_top` → `ga_daily.json` の `[{"date":"YYYY-MM-DD", …}, …]`
- `info` シート: `updated`（書き出した日時）。古ければ（2日以上前）報告でユーザーに伝える。

手順:
1. シートを読み、`ga.json` と `ga_daily.json` を作る。
2. `Artifact` の `asset: true` でダッシュボードに upload し（`url` にダッシュボードのURL）、返ってきた `/_blob/<id>` を `ArtifactData` `update` で `datasets/ga` と `datasets/ga_daily` の `source`（`{kind:"file", url, name}`）と `updated`（`{at, by}`）に書く。
3. ファネルの説明文の期間（`files/index.html` の `Google アナリティクス ◯月◯日〜◯月◯日の記録`）を、`ga_daily` の最初と最後の日付に直す。
4. スナップショットのラベルに「Google アナリティクスは◯/◯までの数字」と `ga_daily` の最後の日付を書く。

シートが読めないとき（スクリプトが止まった等）は、前回の JSON をそのまま使い、報告で伝える。

## 打ち手の予定と効果（日付で管理する）

ページ最後の2枚のカードを、更新のたびに今日の日付で見直す。

- 「次の打ち手」（`id="actions"`）: 1件は `<div class="k-log-item">` に、予定日（`k-log-date`、例「12月14日（月）ごろ」）・何をするか（`k-log-title`）・ねらいの一文（`k-sub`）。締切（12/31）から逆算して日付を置く。予定日を過ぎたのに実施が確認できない項目は、日付を直すか、ユーザーに実施したか聞く。
- 実施したら「実施した打ち手と効果」（`id="done-actions"`）の先頭に移す（新しい順）。日付は実施日にする。
- 効果の行は `<p class="k-sub" data-draw="effect" data-date="YYYY-MM-DD" data-source="daily">—</p>`。実施日の前7日と後7日（7日たっていなければ今日まで）の申込人数を比べて自動で出る。数字は HTML に直書きしない。
- GAで直接測れるもの（例: 上のボタンは `click_form_top`）は、打ち手ごとにGAのイベント名を分け、`dash.calc` で出して `data-draw` で出す。

## 設定値を変える

`files/index.html` の `text` を `str_replace` で直す。同じ値が2か所にあるものは両方直す。

- **目標人数**（いま100）: `GOAL: 100,`（`window.K`）と、`summary` 計算の `to_goal: Math.max(0, 100 - …)`。見出しの「1日◯人のペースが必要」とグラフの点線（今日→締切に目標）はここから自動で出る。
- **費用**（いま2,500,000円）: `COST: 2500000,`（`window.K`）と、`summary` 計算の `const COST = 2500000;`。
- **会費**: `summary` 計算の 24000 / 19000（事前振込。`need_people` の割り算も 24000）と 25000 / 20000（当日）。
- 見込み（予想）は出さない方針（ユーザーの指示）。必要ペースと直近7日の実績だけを出す。
- **締切・募集開始**: `DEADLINE: '2026-12-31'`、`START: '2026-11-01'`、グラフの始まり `AXIS_START: '2026-10-17'`。

ページは「one-writer」形式（先頭に `<meta name="dash-one-writer">`）。文言は HTML に直接書き、データで変わる数字だけ `data-draw` のドローイングで出す。数字を HTML に直書きしない。

## 共有用スナップショットとPDFを作り直す（「スナップショット更新して」「PDFにして」）

ダッシュボード本体は、見る人それぞれに Claude のアカウントと Google ドライブの接続が要る。誰でも見られるように、数字を埋め込んだ共有用HTMLを別のアーティファクトにしてある。

共有用スナップショット: https://claude.ai/artifact/6nWYtxfXwn5qUhohaTmdre （ふつうのHTMLのアーティファクト。「リンクを知っている全員」に公開されていて、差し替えると開いている人の画面もすぐ変わる。だから名前・メール・メッセージなど個人の情報は絶対に入れない）

Dashboard 型にはPDF出力が無く、ページから印刷も呼べない。PDFは同じHTMLを手元の Chrome で印刷して作る。

1. 材料をスクラッチパッドの作業フォルダにそろえる。
   - `page.html`: `ArtifactData` `get` で `files/index.html` を `out_dir` 付きで取り、その JSON の `text` を保存する。
   - `responses.json`: Google Drive `read_file_content`（上の fileId）で回答を読み、1回答1行の `[{"date":"YYYY-MM-DD","status":"参加","companions":0,"children":0,"payment":"事前振込"}, …]` にする。`payment` は「事前振込」「当日払い」「未定」のどれか。**名前・メール・メッセージは入れない。**
   - `ga.json` と `ga_daily.json`: 最新のGA転記ファイル（GAも更新するなら先に上の手順で取り直す）。
2. 組み立てる（スクリプトはこのスキルのフォルダにある）:
   ```bash
   python3 -I .claude/skills/update-kpi-dashboard/build_snapshot.py --page WORK/page.html --responses WORK/responses.json --ga WORK/ga.json --ga-daily WORK/ga_daily.json --label "2026年◯月◯日時点のスナップショット（フォーム回答は◯/◯、Google アナリティクスは◯/◯までの数字）" --as-of 2026-◯◯-◯◯ --out-dir WORK
   ```
   `WORK/kpi-snapshot.html`（共有用）と `WORK/export.html`（PDF用）ができる。
3. 共有用HTML: `Artifact` で `file_path` に `WORK/kpi-snapshot.html`、`url` に上の共有用スナップショットのURLを渡して publish する（URLを変えないため。別の会話からなら先に `action: "read"` が要る）。
4. PDF:
   ```bash
   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --no-pdf-header-footer --window-size=1120,1600 --virtual-time-budget=15000 --print-to-pdf="WORK/08同窓会KPI_YYYY-MM-DD.pdf" "file://WORK/export.html"
   ```
   確認したいときは同じコマンドを `--screenshot="WORK/preview.png"` にして画像を見る。できたPDFは `SendUserFile` で渡す。

## 書いたあとの確認

`ArtifactData` `get` で `data/users/me` の `check` を読む。`checking` なら読み直す（5回まで）。ドキュメントが無ければ問題なし。`failed` なら `page` の内容を見て直す。レンダリングやスクリーンショットでの確認はしない。

最後にユーザーへ、何を更新したか（GAの期間、主な数字の変化）を短く伝える。
