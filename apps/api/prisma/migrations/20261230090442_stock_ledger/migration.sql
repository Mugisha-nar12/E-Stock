-- CreateEnum
CREATE TYPE "stock_transaction_type" AS ENUM ('OPENING_BALANCE', 'STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT', 'REVERSAL');

-- CreateTable
CREATE TABLE "stock_balances" (
    "company_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "quantity" DECIMAL(18,3) NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stock_balances_pkey" PRIMARY KEY ("location_id","product_id")
);

-- CreateTable
CREATE TABLE "stock_transactions" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "type" "stock_transaction_type" NOT NULL,
    "reference" VARCHAR(80),
    "reason" VARCHAR(300),
    "posted_by_id" UUID NOT NULL,
    "request_key" UUID NOT NULL,
    "reversal_of_id" UUID,
    "posted_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stock_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "transaction_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "quantity_change" DECIMAL(18,3) NOT NULL,
    "balance_after" DECIMAL(18,3) NOT NULL,
    "posted_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "stock_balances_company_id_product_id_idx" ON "stock_balances"("company_id", "product_id");

-- CreateIndex
CREATE INDEX "stock_balances_company_id_location_id_idx" ON "stock_balances"("company_id", "location_id");

-- CreateIndex
CREATE INDEX "stock_transactions_company_id_posted_by_id_idx" ON "stock_transactions"("company_id", "posted_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transactions_company_id_id_key" ON "stock_transactions"("company_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transactions_company_id_reversal_of_id_key" ON "stock_transactions"("company_id", "reversal_of_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transactions_posted_by_id_request_key_key" ON "stock_transactions"("posted_by_id", "request_key");

-- CreateIndex
CREATE INDEX "stock_movements_company_id_transaction_id_idx" ON "stock_movements"("company_id", "transaction_id");

-- CreateIndex
CREATE INDEX "stock_movements_company_id_posted_at_idx" ON "stock_movements"("company_id", "posted_at");

-- CreateIndex
CREATE INDEX "stock_movements_company_id_product_id_posted_at_idx" ON "stock_movements"("company_id", "product_id", "posted_at");

-- CreateIndex
CREATE INDEX "stock_movements_company_id_location_id_posted_at_idx" ON "stock_movements"("company_id", "location_id", "posted_at");

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_company_id_location_id_fkey" FOREIGN KEY ("company_id", "location_id") REFERENCES "stock_locations"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_company_id_product_id_fkey" FOREIGN KEY ("company_id", "product_id") REFERENCES "products"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transactions" ADD CONSTRAINT "stock_transactions_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transactions" ADD CONSTRAINT "stock_transactions_company_id_posted_by_id_fkey" FOREIGN KEY ("company_id", "posted_by_id") REFERENCES "company_memberships"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transactions" ADD CONSTRAINT "stock_transactions_company_id_reversal_of_id_fkey" FOREIGN KEY ("company_id", "reversal_of_id") REFERENCES "stock_transactions"("company_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_company_id_transaction_id_fkey" FOREIGN KEY ("company_id", "transaction_id") REFERENCES "stock_transactions"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_company_id_location_id_fkey" FOREIGN KEY ("company_id", "location_id") REFERENCES "stock_locations"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_company_id_product_id_fkey" FOREIGN KEY ("company_id", "product_id") REFERENCES "products"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Rules that the Prisma schema cannot express.

ALTER TABLE "stock_balances" ADD CONSTRAINT "stock_balances_not_negative" CHECK ("quantity" >= 0);

ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_change_not_zero"
  CHECK ("quantity_change" <> 0);
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_balance_not_negative"
  CHECK ("balance_after" >= 0);

-- A reversal names what it reverses, and nothing else does.
ALTER TABLE "stock_transactions" ADD CONSTRAINT "stock_transactions_reversal_has_original"
  CHECK (("type" = 'REVERSAL') = ("reversal_of_id" IS NOT NULL));

-- Posted stock history is permanent. Mistakes are corrected with new entries.
CREATE TRIGGER "stock_transactions_append_only"
  BEFORE UPDATE OR DELETE ON "stock_transactions"
  FOR EACH ROW EXECUTE FUNCTION "refuse_history_change"();
CREATE TRIGGER "stock_transactions_no_truncate"
  BEFORE TRUNCATE ON "stock_transactions"
  FOR EACH STATEMENT EXECUTE FUNCTION "refuse_history_change"();
CREATE TRIGGER "stock_movements_append_only"
  BEFORE UPDATE OR DELETE ON "stock_movements"
  FOR EACH ROW EXECUTE FUNCTION "refuse_history_change"();
CREATE TRIGGER "stock_movements_no_truncate"
  BEFORE TRUNCATE ON "stock_movements"
  FOR EACH STATEMENT EXECUTE FUNCTION "refuse_history_change"();
