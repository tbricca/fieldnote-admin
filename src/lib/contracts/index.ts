/**
 * The contracts layer. Screens import from here only; they never touch the
 * seed or the store directly. Every service has a USE_MOCKS branch and a
 * TODO(backend) note naming the real endpoint.
 */
export * from "./types";
export { USE_MOCKS, BackendNotConnectedError } from "./config";
export { ordersApi, type OrderTab, type OrderRow, type OrderList, type OrderDetail, type OrderListQuery } from "./orders";
export { customersApi, type CustomerTab, type CustomerRow, type CustomerList, type CustomerSummary, type CustomerListQuery } from "./customers";
export { returnsApi, REASON_LABEL, type ReturnTab, type ReturnRow } from "./returns";
export { productsApi, inventoryApi, ADJUST_REASONS, type ProductRow, type ProductDetail, type InventoryRow, type StockFilter, type ProductListQuery } from "./products";
export { analyticsApi, RANGE_LABEL, type RangeKey, type Overview, type Kpi, type Tasks, type SeriesPoint } from "./analytics";
export { contentApi, type ContentRow, type ContentOverview, type GovernanceIssue, type StockAlert } from "./content";
export { alertsApi, searchApi, type Alert, type SearchResults } from "./alerts";
export { subscribe, getVersion, CURRENT_USER } from "./store";
export { orderDisplayStatus, customerName, refundableQuantity, SLA_HOURS, RETURN_WINDOW_DAYS } from "./derive";
