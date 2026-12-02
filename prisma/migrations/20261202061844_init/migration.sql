-- CreateTable
CREATE TABLE "Person" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Person_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Term" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "start" TEXT NOT NULL,
    "end" TEXT NOT NULL,

    CONSTRAINT "Term_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Department" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fund" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "custodianId" TEXT NOT NULL,
    "restrictedTo" JSONB,
    "deadline" TEXT,

    CONSTRAINT "Fund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Asset" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,
    "unit" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "custodianId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "entryId" TEXT,
    "acquiredAt" TEXT,
    "note" TEXT,

    CONSTRAINT "Asset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustodyTransfer" (
    "id" TEXT NOT NULL,
    "targetKind" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "batchId" TEXT,
    "note" TEXT,

    CONSTRAINT "CustodyTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BudgetLine" (
    "id" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "dept" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "item" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "planned" INTEGER NOT NULL,
    "note" TEXT,

    CONSTRAINT "BudgetLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BudgetAmendment" (
    "id" TEXT NOT NULL,
    "lineId" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "approvedAt" TEXT NOT NULL,
    "ref" TEXT,

    CONSTRAINT "BudgetAmendment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Entry" (
    "id" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "occurredAt" TEXT,
    "lineId" TEXT,
    "dept" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "unitPrice" INTEGER NOT NULL,
    "qty" INTEGER NOT NULL,
    "unit" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "fundId" TEXT NOT NULL,
    "handlerId" TEXT NOT NULL,
    "proof" TEXT NOT NULL,
    "proofUrl" TEXT,
    "claimId" TEXT,
    "note" TEXT,
    "publicDetail" BOOLEAN,

    CONSTRAINT "Entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transfer" (
    "id" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "fromFundId" TEXT NOT NULL,
    "toFundId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "operatorId" TEXT NOT NULL,
    "note" TEXT,

    CONSTRAINT "Transfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SpendRequest" (
    "id" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "lineId" TEXT NOT NULL,
    "applicantId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "purpose" TEXT NOT NULL,
    "submittedAt" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "reviewerId" TEXT,
    "reviewedAt" TEXT,
    "reviewNote" TEXT,

    CONSTRAINT "SpendRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Claim" (
    "id" TEXT NOT NULL,
    "termId" TEXT NOT NULL,
    "lineId" TEXT NOT NULL,
    "requestId" TEXT,
    "applicantId" TEXT NOT NULL,
    "items" JSONB NOT NULL,
    "spentAt" TEXT NOT NULL,
    "submittedAt" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "reviewerId" TEXT,
    "reviewedAt" TEXT,
    "approvedAmount" INTEGER,
    "rejectReasons" JSONB,
    "reviewNote" TEXT,
    "payFundId" TEXT,
    "disbursedAt" TEXT,

    CONSTRAINT "Claim_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Fund_custodianId_idx" ON "Fund"("custodianId");

-- CreateIndex
CREATE INDEX "Asset_custodianId_idx" ON "Asset"("custodianId");

-- CreateIndex
CREATE INDEX "Asset_entryId_idx" ON "Asset"("entryId");

-- CreateIndex
CREATE INDEX "CustodyTransfer_targetKind_targetId_idx" ON "CustodyTransfer"("targetKind", "targetId");

-- CreateIndex
CREATE INDEX "CustodyTransfer_fromId_idx" ON "CustodyTransfer"("fromId");

-- CreateIndex
CREATE INDEX "CustodyTransfer_toId_idx" ON "CustodyTransfer"("toId");

-- CreateIndex
CREATE INDEX "CustodyTransfer_batchId_idx" ON "CustodyTransfer"("batchId");

-- CreateIndex
CREATE INDEX "BudgetLine_termId_idx" ON "BudgetLine"("termId");

-- CreateIndex
CREATE INDEX "BudgetAmendment_lineId_idx" ON "BudgetAmendment"("lineId");

-- CreateIndex
CREATE INDEX "Entry_termId_date_idx" ON "Entry"("termId", "date");

-- CreateIndex
CREATE INDEX "Entry_lineId_idx" ON "Entry"("lineId");

-- CreateIndex
CREATE INDEX "Entry_fundId_idx" ON "Entry"("fundId");

-- CreateIndex
CREATE INDEX "Entry_handlerId_idx" ON "Entry"("handlerId");

-- CreateIndex
CREATE INDEX "Entry_claimId_idx" ON "Entry"("claimId");

-- CreateIndex
CREATE INDEX "Transfer_termId_idx" ON "Transfer"("termId");

-- CreateIndex
CREATE INDEX "Transfer_fromFundId_idx" ON "Transfer"("fromFundId");

-- CreateIndex
CREATE INDEX "Transfer_toFundId_idx" ON "Transfer"("toFundId");

-- CreateIndex
CREATE INDEX "Transfer_operatorId_idx" ON "Transfer"("operatorId");

-- CreateIndex
CREATE INDEX "SpendRequest_termId_idx" ON "SpendRequest"("termId");

-- CreateIndex
CREATE INDEX "SpendRequest_lineId_idx" ON "SpendRequest"("lineId");

-- CreateIndex
CREATE INDEX "SpendRequest_applicantId_idx" ON "SpendRequest"("applicantId");

-- CreateIndex
CREATE INDEX "Claim_termId_idx" ON "Claim"("termId");

-- CreateIndex
CREATE INDEX "Claim_lineId_idx" ON "Claim"("lineId");

-- CreateIndex
CREATE INDEX "Claim_requestId_idx" ON "Claim"("requestId");

-- CreateIndex
CREATE INDEX "Claim_applicantId_idx" ON "Claim"("applicantId");

-- CreateIndex
CREATE INDEX "Claim_payFundId_idx" ON "Claim"("payFundId");

-- AddForeignKey
ALTER TABLE "Fund" ADD CONSTRAINT "Fund_custodianId_fkey" FOREIGN KEY ("custodianId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_custodianId_fkey" FOREIGN KEY ("custodianId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "Entry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustodyTransfer" ADD CONSTRAINT "CustodyTransfer_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustodyTransfer" ADD CONSTRAINT "CustodyTransfer_toId_fkey" FOREIGN KEY ("toId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BudgetLine" ADD CONSTRAINT "BudgetLine_termId_fkey" FOREIGN KEY ("termId") REFERENCES "Term"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BudgetAmendment" ADD CONSTRAINT "BudgetAmendment_lineId_fkey" FOREIGN KEY ("lineId") REFERENCES "BudgetLine"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Entry" ADD CONSTRAINT "Entry_termId_fkey" FOREIGN KEY ("termId") REFERENCES "Term"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Entry" ADD CONSTRAINT "Entry_lineId_fkey" FOREIGN KEY ("lineId") REFERENCES "BudgetLine"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Entry" ADD CONSTRAINT "Entry_fundId_fkey" FOREIGN KEY ("fundId") REFERENCES "Fund"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Entry" ADD CONSTRAINT "Entry_handlerId_fkey" FOREIGN KEY ("handlerId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transfer" ADD CONSTRAINT "Transfer_termId_fkey" FOREIGN KEY ("termId") REFERENCES "Term"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transfer" ADD CONSTRAINT "Transfer_fromFundId_fkey" FOREIGN KEY ("fromFundId") REFERENCES "Fund"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transfer" ADD CONSTRAINT "Transfer_toFundId_fkey" FOREIGN KEY ("toFundId") REFERENCES "Fund"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transfer" ADD CONSTRAINT "Transfer_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpendRequest" ADD CONSTRAINT "SpendRequest_termId_fkey" FOREIGN KEY ("termId") REFERENCES "Term"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpendRequest" ADD CONSTRAINT "SpendRequest_lineId_fkey" FOREIGN KEY ("lineId") REFERENCES "BudgetLine"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpendRequest" ADD CONSTRAINT "SpendRequest_applicantId_fkey" FOREIGN KEY ("applicantId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SpendRequest" ADD CONSTRAINT "SpendRequest_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Claim" ADD CONSTRAINT "Claim_termId_fkey" FOREIGN KEY ("termId") REFERENCES "Term"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Claim" ADD CONSTRAINT "Claim_lineId_fkey" FOREIGN KEY ("lineId") REFERENCES "BudgetLine"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Claim" ADD CONSTRAINT "Claim_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "SpendRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Claim" ADD CONSTRAINT "Claim_applicantId_fkey" FOREIGN KEY ("applicantId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Claim" ADD CONSTRAINT "Claim_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Claim" ADD CONSTRAINT "Claim_payFundId_fkey" FOREIGN KEY ("payFundId") REFERENCES "Fund"("id") ON DELETE SET NULL ON UPDATE CASCADE;
