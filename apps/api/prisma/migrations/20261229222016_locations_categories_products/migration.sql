-- CreateEnum
CREATE TYPE "location_type" AS ENUM ('WAREHOUSE', 'SHOP', 'OTHER');

-- CreateEnum
CREATE TYPE "record_status" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateTable
CREATE TABLE "stock_locations" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "type" "location_type" NOT NULL,
    "address" VARCHAR(300),
    "manager_membership_id" UUID,
    "status" "record_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "stock_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership_locations" (
    "company_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "membership_locations_pkey" PRIMARY KEY ("membership_id","location_id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "description" VARCHAR(300),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "category_id" UUID,
    "name" VARCHAR(160) NOT NULL,
    "sku" VARCHAR(40) NOT NULL,
    "barcode" VARCHAR(60),
    "description" VARCHAR(1000),
    "unit" VARCHAR(20) NOT NULL,
    "purchase_price" DECIMAL(18,4) NOT NULL,
    "selling_price" DECIMAL(18,4) NOT NULL,
    "minimum_stock" DECIMAL(18,3) NOT NULL DEFAULT 0,
    "status" "record_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "stock_locations_company_id_manager_membership_id_idx" ON "stock_locations"("company_id", "manager_membership_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_locations_company_id_code_key" ON "stock_locations"("company_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "stock_locations_company_id_id_key" ON "stock_locations"("company_id", "id");

-- CreateIndex
CREATE INDEX "membership_locations_company_id_location_id_idx" ON "membership_locations"("company_id", "location_id");

-- CreateIndex
CREATE UNIQUE INDEX "categories_company_id_id_key" ON "categories"("company_id", "id");

-- CreateIndex
CREATE INDEX "products_company_id_category_id_idx" ON "products"("company_id", "category_id");

-- CreateIndex
CREATE INDEX "products_company_id_status_name_idx" ON "products"("company_id", "status", "name");

-- CreateIndex
CREATE UNIQUE INDEX "products_company_id_sku_key" ON "products"("company_id", "sku");

-- CreateIndex
CREATE UNIQUE INDEX "products_company_id_barcode_key" ON "products"("company_id", "barcode");

-- CreateIndex
CREATE UNIQUE INDEX "products_company_id_id_key" ON "products"("company_id", "id");

-- AddForeignKey
ALTER TABLE "stock_locations" ADD CONSTRAINT "stock_locations_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_locations" ADD CONSTRAINT "stock_locations_company_id_manager_membership_id_fkey" FOREIGN KEY ("company_id", "manager_membership_id") REFERENCES "company_memberships"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_locations" ADD CONSTRAINT "membership_locations_company_id_membership_id_fkey" FOREIGN KEY ("company_id", "membership_id") REFERENCES "company_memberships"("company_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membership_locations" ADD CONSTRAINT "membership_locations_company_id_location_id_fkey" FOREIGN KEY ("company_id", "location_id") REFERENCES "stock_locations"("company_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_company_id_category_id_fkey" FOREIGN KEY ("company_id", "category_id") REFERENCES "categories"("company_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Rules that the Prisma schema cannot express.

-- Codes are compared without regard to case, so they are stored in upper case only.
ALTER TABLE "stock_locations" ADD CONSTRAINT "stock_locations_code_upper_case" CHECK ("code" = upper("code"));
ALTER TABLE "products" ADD CONSTRAINT "products_sku_upper_case" CHECK ("sku" = upper("sku"));

-- "Drinks" and "drinks" are the same category.
CREATE UNIQUE INDEX "categories_company_id_lower_name_key" ON "categories" ("company_id", lower("name"));

ALTER TABLE "products" ADD CONSTRAINT "products_amounts_not_negative"
  CHECK ("purchase_price" >= 0 AND "selling_price" >= 0 AND "minimum_stock" >= 0);
