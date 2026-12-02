#!/bin/sh

set -e

git pull
pnpm install
pnpm exec prisma migrate deploy
pnpm build
pm2 restart ledger
pm2 reset ledger
