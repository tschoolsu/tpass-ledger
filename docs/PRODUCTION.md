# T-Ledger 正式版規格

原型（`docs/DESIGN.md`）已核可。本檔只寫正式版和原型不同的地方。

## 1. 身分與權限（2026-12-02 決定）

| T-Pass `perm.role` | 帳務身分 `Role` | 能做什麼 |
| --- | --- | --- |
| `admin` | `finance` 財務 | 全部：期初設定、記帳、改預算、調撥、審核、撥款、財物、移交 |
| `moderator` | `officer` 幹部（含會長） | 看全部內部帳；送申請／核銷；審核別人的單；登錄、修改財物；移交自己保管的東西 |
| `default` | `public` | 只看 `/public`（等同未登入） |
| `read:false` | — | 導去 deniedUrl |

- 原型的 `president` 與 `member` 合併成 `officer`。部員不再只看自己部門；不存「人屬於哪個部門」。
- 迴避原則不變：不能審、不能撥自己的單。
- 撥款：財務撥；財務本人代墊的單由任一位幹部撥。
- `Person.role` 是登入時的快照（給「申請人是不是財務」這類判斷用）；**操作者本人的身分一律以當次 JWT 為準**。

## 2. 學期與資料範圍

- 正式版從空白開始。財務先做期初設定：開學期、部門、預算科目（期初數）、存放位置；之後記一筆「上屆餘款」收入把錢帶進各存放位置。
- 每學期獨立結算：預算科目、修正、帳目、調撥、申請、核銷都掛學期。存放位置、財物、保管紀錄、人、部門跨學期共用。
- 存放位置的餘額只算該學期的帳（期初靠「上屆餘款」帶入），和學生會現行帳務總表的做法一致。
- 目前學期＝包含今天的學期；沒有就取最近一個。各頁可用 `?term=<id>` 切換學期。已結束的學期唯讀；目前與未來的學期可寫（財務能提前做下學期期初設定）。是否可寫由 server 判斷。

## 3. 架構

- domain 純函式（`src/lib/ledger/`）原封不動地在 server 端執行：
  `act(name, input, termId)` server action → guard → 交易內 `pg_advisory_xact_lock`（全域）→ 檢查學期未結束 → 讀出該學期的 `LedgerState` → 跑 `ACTIONS[name](state, input, actorId, today)` → 逐集合比對 id 寫回差異 → `revalidatePath("/", "layout")`。
- `today` 由 server 以 Asia/Taipei 時區產生，不信任前端。
- 頁面是 server component：guard、讀 state、交給既有的 client 元件。`/public` 只把 `publicView()` 的結果傳到前端，不送完整 state。
- 憑證先維持「貼連結」（Drive），不做上傳。

## 4. 上線（人做）

見 README〈上線〉。重點：registry 登記 `ledger`（port 3010、db `t_ledger`、strategy `migrate`）、auth `/admin` 給財務 admin、幹部 moderator。
