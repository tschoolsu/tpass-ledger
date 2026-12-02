# T-Ledger 帳務

學生會帳務：預算、記帳、申請／核銷、保管與移交、公開帳目。

- 設計：`docs/DESIGN.md`（原型）、`docs/PRODUCTION.md`（正式版差異、權限、學期規則）
- 權限：T-Pass `admin`＝財務、`moderator`＝會長與幹部、其餘只看 `/public`

## 本機開發

```bash
pnpm install
cp .env.example .env.local      # 填 auth 位址與 DATABASE_URL
pnpm exec prisma migrate deploy
pnpm dev                        # https://ledger.lvh.me:3010
```

驗證：`pnpm test`、`pnpm exec tsc --noEmit`、`pnpm lint`、`pnpm build`。
資料庫測試：`DATABASE_URL=... pnpm exec vitest run src/lib/persist`。
給會長看的單檔原型：`pnpm artifact` → `artifact/index.html`。

## 上線（人做，照順序）

步驟細節在 tpass-ops 的 `docs/HOST.md` §4，這裡只列 ledger 的值。

1. **registry**：`tpass-registry` 分支 `add-ledger` 開 PR 並合併（`deployed` 先維持 `false`）。
2. **GitHub**：建 `tschoolsu/tpass-ledger`，push 這個 repo。
3. **Cloudflare**：加 `ledger` 子網域 DNS（A 記錄、橘雲）。
4. **主機 root 段**：建 role／db `t_ledger`；nginx 抄一份改 `server_name` 與 port `3010`。
5. **主機 service 段**：clone → 照 `.env.example` 填 `.env` → `pnpm install` → `next typegen` → `prisma generate && prisma migrate deploy` → `pnpm build` → `pm2 start ecosystem.config.js && pm2 save`。
6. **註冊表收尾**：主機 `service.json` 加 ledger，重新部署 auth 與 portal。
7. **權限**：auth `/admin` 給財務 `admin`、會長與幹部 `moderator`。
8. **驗收**：財務登入 → 開學期 → 期初設定；幹部登入送一張核銷；未登入開 `/public`。
9. registry 把 `deployed` 改成 `true`。
