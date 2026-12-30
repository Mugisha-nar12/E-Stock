import { z } from 'zod';
import { isPeriodInOrder, periodFields, periodOrderError } from './period.js';
import {
  stockAlertFilterSchema,
  stockAlertSchema,
  stockProductSchema,
  stockSearchFields,
} from './stock.js';

/** A longer report lists only its first rows. Its totals always cover everything. */
export const REPORT_ROW_LIMIT = 5000;

const countField = z.number().int().min(0);

function reportSchema<Row extends z.ZodType>(row: Row) {
  return z.object({ rows: z.array(row), rowCount: countField });
}

export const stockReportQuerySchema = z.object({
  ...stockSearchFields,
  alert: stockAlertFilterSchema.optional(),
});
export type StockReportQuery = z.output<typeof stockReportQuerySchema>;

export const stockReportRowSchema = z.object({
  product: stockProductSchema,
  category: z.string().nullable(),
  quantity: z.string(),
  minimumStock: z.string(),
  alert: stockAlertSchema.nullable(),
  purchasePrice: z.string(),
  /** Quantity times purchase price, rounded to two decimals. */
  value: z.string(),
});
export type StockReportRow = z.infer<typeof stockReportRowSchema>;
export const stockReportSchema = reportSchema(stockReportRowSchema).extend({
  totalValue: z.string(),
});
export type StockReport = z.infer<typeof stockReportSchema>;

/** The web app reads these from the address, where the days may be in the wrong order. */
export const movementReportFieldsSchema = z.object({ ...periodFields, ...stockSearchFields });
export const movementReportQuerySchema = movementReportFieldsSchema.refine(
  isPeriodInOrder,
  periodOrderError,
);
export type MovementReportQuery = z.output<typeof movementReportQuerySchema>;

/** For each product: opening plus received minus left is closing. */
export const movementReportRowSchema = z.object({
  product: stockProductSchema,
  opening: z.string(),
  received: z.string(),
  left: z.string(),
  closing: z.string(),
});
export type MovementReportRow = z.infer<typeof movementReportRowSchema>;
export const movementReportSchema = reportSchema(movementReportRowSchema);
export type MovementReport = z.infer<typeof movementReportSchema>;

export const tradeReportFieldsSchema = z.object({
  ...periodFields,
  locationId: z.uuid().optional(),
});
export const tradeReportQuerySchema = tradeReportFieldsSchema.refine(
  isPeriodInOrder,
  periodOrderError,
);
export type TradeReportQuery = z.output<typeof tradeReportQuerySchema>;

/** Purchases or sales that are confirmed. Cancelled ones are left out. */
export const tradeReportRowSchema = z.object({
  id: z.uuid(),
  reference: z.string(),
  date: z.iso.date(),
  contactName: z.string().nullable(),
  locationName: z.string(),
  invoiceNumber: z.string().nullable(),
  total: z.string(),
});
export type TradeReportRow = z.infer<typeof tradeReportRowSchema>;
export const tradeReportSchema = reportSchema(tradeReportRowSchema).extend({ total: z.string() });
export type TradeReport = z.infer<typeof tradeReportSchema>;

/** The same purchases or sales, added up for each product. Its total is the same. */
export const tradeProductRowSchema = z.object({
  product: stockProductSchema,
  quantity: z.string(),
  total: z.string(),
});
export type TradeProductRow = z.infer<typeof tradeProductRowSchema>;
export const tradeProductReportSchema = reportSchema(tradeProductRowSchema).extend({
  total: z.string(),
});
export type TradeProductReport = z.infer<typeof tradeProductReportSchema>;
