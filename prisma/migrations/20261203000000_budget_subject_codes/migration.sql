-- 預算科目改成「款（部門編號）／項（必填）／目（選填）」：既有資料保留，新欄位可為空。
ALTER TABLE "Department" ADD COLUMN "code" TEXT;

ALTER TABLE "BudgetLine" ADD COLUMN "subjectCode" TEXT,
ALTER COLUMN "item" DROP NOT NULL;
