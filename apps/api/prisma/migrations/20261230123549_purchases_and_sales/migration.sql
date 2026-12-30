-- CreateEnum
CREATE TYPE "trade_status" AS ENUM ('CONFIRMED', 'CANCELLED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "stock_transaction_type" ADD VALUE 'PURCHASE';
ALTER TYPE "stock_transaction_type" ADD VALUE 'SALE';

-- AlterTable
ALTER TABLE "companies" ADD COLUMN     "last_purchase_number" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "last_sale_number" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "stock_transactions" ADD COLUMN     "purchase_id" UUID,
ADD COLUMN     "sale_id" UUID;

-- CreateTable
CREATE TABLE "suppliers" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "phone" VARCHAR(40),
    "email" VARCHAR(254),
    "address" VARCHAR(300),
    "status" "record_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "phone" VARCHAR(40),
    "email" VARCHAR(254),
    "address" VARCHAR(300),
    "status" "record_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchases" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "location_id" UUID NOT NULL,
    "supplier_id" UUID,
    "invoice_number" VARCHAR(80),
    "purchase_date" DATE NOT NULL,
    "total" DECIMAL(18,2) NOT NULL,
    "note" VARCHAR(300),
    "status" "trade_status" NOT NULL DEFAULT 'CONFIRMED',
    "created_by_id" UUID NOT NULL,
    "request_key" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelled_by_id" UUID,
    "cancelled_at" TIMESTAMPTZ(3),
    "cancel_reason" VARCHAR(300),

    CONSTRAINT "purchases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_items" (
    "company_id" UUID NOT NULL,
    "purchase_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "quantity" DECIMAL(18,3) NOT NULL,
    "unit_cost" DECIMAL(18,4) NOT NULL,
    "replaced_price" DECIMAL(18,4),
    "line_total" DECIMAL(18,2) NOT NULL,

    CONSTRAINT "purchase_items_pkey" PRIMARY KEY ("purchase_id","product_id")
);

-- CreateTable
CREATE TABLE "sales" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "location_id" UUID NOT NULL,
    "customer_id" UUID,
    "invoice_number" VARCHAR(80),
    "sale_date" DATE NOT NULL,
    "total" DECIMAL(18,2) NOT NULL,
    "note" VARCHAR(300),
    "status" "trade_status" NOT NULL DEFAULT 'CONFIRMED',
    "created_by_id" UUID NOT NULL,
    "request_key" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelled_by_id" UUID,
    "cancelled_at" TIMESTAMPTZ(3),
    "cancel_reason" VARCHAR(300),

    CONSTRAINT "sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_items" (
    "company_id" UUID NOT NULL,
    "sale_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "quantity" DECIMAL(18,3) NOT NULL,
    "unit_price" DECIMAL(18,4) NOT NULL,
    "unit_cost" DECIMAL(18,4) NOT NULL,
    "line_total" DECIMAL(18,2) NOT NULL,

    CONSTRAINT "sale_items_pkey" PRIMARY KEY ("sale_id","product_id")
);

-- CreateIndex
CREATE INDEX "suppliers_company_id_status_name_idx" ON "suppliers"("company_id", "status", "name");

-- CreateIndex
CREATE UNIQUE INDEX "suppliers_company_id_id_key" ON "suppliers"("company_id", "id");

-- CreateIndex
CREATE INDEX "customers_company_id_status_name_idx" ON "customers"("company_id", "status", "name");

-- CreateIndex
CREATE UNIQUE INDEX "customers_company_id_id_key" ON "customers"("company_id", "id");

-- CreateIndex
CREATE INDEX "purchases_company_id_purchase_date_idx" ON "purchases"("company_id", "purchase_date");

-- CreateIndex
CREATE INDEX "purchases_company_id_location_id_idx" ON "purchases"("company_id", "location_id");

-- CreateIndex
CREATE INDEX "purchases_company_id_supplier_id_idx" ON "purchases"("company_id", "supplier_id");

-- CreateIndex
CREATE INDEX "purchases_company_id_created_by_id_idx" ON "purchases"("company_id", "created_by_id");

-- CreateIndex
CREATE INDEX "purchases_company_id_cancelled_by_id_idx" ON "purchases"("company_id", "cancelled_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "purchases_company_id_id_key" ON "purchases"("company_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "purchases_company_id_number_key" ON "purchases"("company_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "purchases_created_by_id_request_key_key" ON "purchases"("created_by_id", "request_key");

-- CreateIndex
CREATE UNIQUE INDEX "purchases_one_per_invoice" ON "purchases"("company_id", "supplier_id", "invoice_number") WHERE (status = 'CONFIRMED');

-- CreateIndex
CREATE INDEX "purchase_items_company_id_purchase_id_idx" ON "purchase_items"("company_id", "purchase_id");

-- CreateIndex
CREATE INDEX "purchase_items_company_id_product_id_idx" ON "purchase_items"("company_id", "product_id");

-- CreateIndex
CREATE INDEX "sales_company_id_sale_date_idx" ON "sales"("company_id", "sale_date");

-- CreateIndex
CREATE INDEX "sales_company_id_location_id_idx" ON "sales"("company_id", "location_id");

-- CreateIndex
CREATE INDEX "sales_company_id_customer_id_idx" ON "sales"("company_id", "customer_id");

-- CreateIndex
CREATE INDEX "sales_company_id_created_by_id_idx" ON "sales"("company_id", "created_by_id");

-- CreateIndex
CREATE INDEX "sales_company_id_cancelled_by_id_idx" ON "sales"("company_id", "cancelled_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "sales_company_id_id_key" ON "sales"("company_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "sales_company_id_number_key" ON "sales"("company_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "sales_created_by_id_request_key_key" ON "sales"("created_by_id", "request_key");

-- CreateIndex
CREATE INDEX "sale_items_company_id_sale_id_idx" ON "sale_items"("company_id", "sale_id");

-- CreateIndex
CREATE INDEX "sale_items_company_id_product_id_idx" ON "sale_items"("company_id", "product_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transactions_company_id_purchase_id_key" ON "stock_transactions"("company_id", "purchase_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_transactions_company_id_sale_id_key" ON "stock_transactions"("company_id", "sale_id");

-- AddForeignKey
ALTER TABLE "stock_transactions" ADD CONSTRAINT "stock_transactions_company_id_purchase_id_fkey" FOREIGN KEY ("company_id", "purchase_id") REFERENCES "purchases"("company_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "stock_transactions" ADD CONSTRAINT "stock_transactions_company_id_sale_id_fkey" FOREIGN KEY ("company_id", "sale_id") REFERENCES "sales"("company_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_company_id_location_id_fkey" FOREIGN KEY ("company_id", "location_id") REFERENCES "stock_locations"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_company_id_supplier_id_fkey" FOREIGN KEY ("company_id", "supplier_id") REFERENCES "suppliers"("company_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_company_id_created_by_id_fkey" FOREIGN KEY ("company_id", "created_by_id") REFERENCES "company_memberships"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_company_id_cancelled_by_id_fkey" FOREIGN KEY ("company_id", "cancelled_by_id") REFERENCES "company_memberships"("company_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "purchase_items" ADD CONSTRAINT "purchase_items_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_items" ADD CONSTRAINT "purchase_items_company_id_purchase_id_fkey" FOREIGN KEY ("company_id", "purchase_id") REFERENCES "purchases"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_items" ADD CONSTRAINT "purchase_items_company_id_product_id_fkey" FOREIGN KEY ("company_id", "product_id") REFERENCES "products"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_company_id_location_id_fkey" FOREIGN KEY ("company_id", "location_id") REFERENCES "stock_locations"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_company_id_customer_id_fkey" FOREIGN KEY ("company_id", "customer_id") REFERENCES "customers"("company_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_company_id_created_by_id_fkey" FOREIGN KEY ("company_id", "created_by_id") REFERENCES "company_memberships"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_company_id_cancelled_by_id_fkey" FOREIGN KEY ("company_id", "cancelled_by_id") REFERENCES "company_memberships"("company_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_company_id_sale_id_fkey" FOREIGN KEY ("company_id", "sale_id") REFERENCES "sales"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_company_id_product_id_fkey" FOREIGN KEY ("company_id", "product_id") REFERENCES "products"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;



-- Rules that the Prisma schema cannot express.

ALTER TABLE "purchase_items" ADD CONSTRAINT "purchase_items_quantity_above_zero"
  CHECK ("quantity" > 0);
ALTER TABLE "purchase_items" ADD CONSTRAINT "purchase_items_line_total_is_exact"
  CHECK ("unit_cost" >= 0 AND "line_total" = round("quantity" * "unit_cost", 2));
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_quantity_above_zero"
  CHECK ("quantity" > 0);
ALTER TABLE "sale_items" ADD CONSTRAINT "sale_items_line_total_is_exact"
  CHECK ("unit_price" >= 0 AND "unit_cost" >= 0
    AND "line_total" = round("quantity" * "unit_price", 2));

-- A cancelled purchase or sale always says who cancelled it, when and why.
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_cancellation_is_complete"
  CHECK (num_nonnulls("cancelled_by_id", "cancelled_at", "cancel_reason")
    = CASE WHEN "status" = 'CANCELLED' THEN 3 ELSE 0 END);
ALTER TABLE "sales" ADD CONSTRAINT "sales_cancellation_is_complete"
  CHECK (num_nonnulls("cancelled_by_id", "cancelled_at", "cancel_reason")
    = CASE WHEN "status" = 'CANCELLED' THEN 3 ELSE 0 END);

-- An entry names its purchase or sale, and nothing else does. The cast to text is needed because a
-- new enum value cannot be used in the transaction that adds it.
ALTER TABLE "stock_transactions" ADD CONSTRAINT "stock_transactions_purchase_has_source"
  CHECK (("type"::text = 'PURCHASE') = ("purchase_id" IS NOT NULL));
ALTER TABLE "stock_transactions" ADD CONSTRAINT "stock_transactions_sale_has_source"
  CHECK (("type"::text = 'SALE') = ("sale_id" IS NOT NULL));

-- A saved purchase or sale never changes, except that it can be cancelled once.
CREATE FUNCTION "allow_only_cancellation"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  cancellation CONSTANT text[] := ARRAY['status', 'cancelled_by_id', 'cancelled_at', 'cancel_reason'];
BEGIN
  IF OLD."status" <> 'CONFIRMED' OR NEW."status" <> 'CANCELLED'
    OR to_jsonb(OLD) - cancellation <> to_jsonb(NEW) - cancellation THEN
    RAISE EXCEPTION 'Rows in % are permanent and can only be cancelled', TG_TABLE_NAME;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "purchases_only_cancelled"
  BEFORE UPDATE ON "purchases"
  FOR EACH ROW EXECUTE FUNCTION "allow_only_cancellation"();
CREATE TRIGGER "purchases_no_delete"
  BEFORE DELETE ON "purchases"
  FOR EACH ROW EXECUTE FUNCTION "refuse_history_change"();
CREATE TRIGGER "purchase_items_append_only"
  BEFORE UPDATE OR DELETE ON "purchase_items"
  FOR EACH ROW EXECUTE FUNCTION "refuse_history_change"();
CREATE TRIGGER "sales_only_cancelled"
  BEFORE UPDATE ON "sales"
  FOR EACH ROW EXECUTE FUNCTION "allow_only_cancellation"();
CREATE TRIGGER "sales_no_delete"
  BEFORE DELETE ON "sales"
  FOR EACH ROW EXECUTE FUNCTION "refuse_history_change"();
CREATE TRIGGER "sale_items_append_only"
  BEFORE UPDATE OR DELETE ON "sale_items"
  FOR EACH ROW EXECUTE FUNCTION "refuse_history_change"();
