-- CreateEnum
CREATE TYPE "transfer_status" AS ENUM ('PENDING_APPROVAL', 'APPROVED', 'IN_TRANSIT', 'RECEIVED', 'REJECTED', 'CANCELLED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "stock_transaction_type" ADD VALUE 'TRANSFER_OUT';
ALTER TYPE "stock_transaction_type" ADD VALUE 'TRANSFER_IN';

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "last_transfer_number" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "transfers_need_approval" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "stock_transactions" ADD COLUMN     "transfer_id" UUID;

-- CreateTable
CREATE TABLE "stock_transfers" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "from_location_id" UUID NOT NULL,
    "to_location_id" UUID NOT NULL,
    "status" "transfer_status" NOT NULL,
    "note" VARCHAR(300),
    "requested_by_id" UUID NOT NULL,
    "request_key" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stock_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_transfer_items" (
    "company_id" UUID NOT NULL,
    "transfer_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "requested_quantity" DECIMAL(18,3) NOT NULL,
    "sent_quantity" DECIMAL(18,3),
    "received_quantity" DECIMAL(18,3),

    CONSTRAINT "stock_transfer_items_pkey" PRIMARY KEY ("transfer_id","product_id")
);

-- CreateTable
CREATE TABLE "stock_transfer_events" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "transfer_id" UUID NOT NULL,
    "status" "transfer_status" NOT NULL,
    "note" VARCHAR(300),
    "done_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_transfer_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "stock_transfers_company_id_status_idx" ON "stock_transfers"("company_id", "status");

-- CreateIndex
CREATE INDEX "stock_transfers_company_id_from_location_id_idx" ON "stock_transfers"("company_id", "from_location_id");

-- CreateIndex
CREATE INDEX "stock_transfers_company_id_to_location_id_idx" ON "stock_transfers"("company_id", "to_location_id");

-- CreateIndex
CREATE INDEX "stock_transfers_company_id_requested_by_id_idx" ON "stock_transfers"("company_id", "requested_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transfers_company_id_id_key" ON "stock_transfers"("company_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transfers_company_id_number_key" ON "stock_transfers"("company_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transfers_requested_by_id_request_key_key" ON "stock_transfers"("requested_by_id", "request_key");

-- CreateIndex
CREATE INDEX "stock_transfer_items_company_id_transfer_id_idx" ON "stock_transfer_items"("company_id", "transfer_id");

-- CreateIndex
CREATE INDEX "stock_transfer_items_company_id_product_id_idx" ON "stock_transfer_items"("company_id", "product_id");

-- CreateIndex
CREATE INDEX "stock_transfer_events_company_id_done_by_id_idx" ON "stock_transfer_events"("company_id", "done_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transfer_events_company_id_transfer_id_status_key" ON "stock_transfer_events"("company_id", "transfer_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transactions_company_id_transfer_id_type_key" ON "stock_transactions"("company_id", "transfer_id", "type");

-- AddForeignKey
ALTER TABLE "stock_transactions" ADD CONSTRAINT "stock_transactions_company_id_transfer_id_fkey" FOREIGN KEY ("company_id", "transfer_id") REFERENCES "stock_transfers"("company_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_company_id_from_location_id_fkey" FOREIGN KEY ("company_id", "from_location_id") REFERENCES "stock_locations"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_company_id_to_location_id_fkey" FOREIGN KEY ("company_id", "to_location_id") REFERENCES "stock_locations"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_company_id_requested_by_id_fkey" FOREIGN KEY ("company_id", "requested_by_id") REFERENCES "company_memberships"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_company_id_transfer_id_fkey" FOREIGN KEY ("company_id", "transfer_id") REFERENCES "stock_transfers"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_company_id_product_id_fkey" FOREIGN KEY ("company_id", "product_id") REFERENCES "products"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_events" ADD CONSTRAINT "stock_transfer_events_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_events" ADD CONSTRAINT "stock_transfer_events_company_id_transfer_id_fkey" FOREIGN KEY ("company_id", "transfer_id") REFERENCES "stock_transfers"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_transfer_events" ADD CONSTRAINT "stock_transfer_events_company_id_done_by_id_fkey" FOREIGN KEY ("company_id", "done_by_id") REFERENCES "company_memberships"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;



-- Rules that the Prisma schema cannot express.

ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_two_locations"
  CHECK ("from_location_id" <> "to_location_id");

ALTER TABLE "stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_requested_above_zero"
  CHECK ("requested_quantity" > 0);
ALTER TABLE "stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_sent_within_requested"
  CHECK ("sent_quantity" BETWEEN 0 AND "requested_quantity");
ALTER TABLE "stock_transfer_items" ADD CONSTRAINT "stock_transfer_items_received_within_sent"
  CHECK ("received_quantity" IS NULL
    OR ("sent_quantity" IS NOT NULL AND "received_quantity" BETWEEN 0 AND "sent_quantity"));

-- An entry names its transfer, and nothing else does. The cast to text is needed because a new enum
-- value cannot be used in the transaction that adds it.
ALTER TABLE "stock_transactions" ADD CONSTRAINT "stock_transactions_transfer_has_source"
  CHECK (("type"::text IN ('TRANSFER_OUT', 'TRANSFER_IN')) = ("transfer_id" IS NOT NULL));

-- Transfers move from one status to the next, but are never deleted. Their history never changes.
CREATE TRIGGER "stock_transfers_no_delete"
  BEFORE DELETE ON "stock_transfers"
  FOR EACH ROW EXECUTE FUNCTION "refuse_history_change"();
CREATE TRIGGER "stock_transfer_items_no_delete"
  BEFORE DELETE ON "stock_transfer_items"
  FOR EACH ROW EXECUTE FUNCTION "refuse_history_change"();
CREATE TRIGGER "stock_transfer_events_append_only"
  BEFORE UPDATE OR DELETE ON "stock_transfer_events"
  FOR EACH ROW EXECUTE FUNCTION "refuse_history_change"();
CREATE TRIGGER "stock_transfer_events_no_truncate"
  BEFORE TRUNCATE ON "stock_transfer_events"
  FOR EACH STATEMENT EXECUTE FUNCTION "refuse_history_change"();
