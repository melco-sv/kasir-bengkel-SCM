/** Bentuk data dari API Rust. Nilai uang dikirim sebagai teks desimal, misalnya "15000.00". */
export type Money = string;

export type Page<T> = { items: T[]; page: number; per_page: number; total: number };

export type User = {
  id: number;
  name: string;
  email: string;
  role: "pemilik" | "kasir";
  is_active: boolean;
  /** Izin yang berlaku; pemilik selalu punya semuanya. */
  can_manage_stock: boolean;
  can_view_reports: boolean;
  can_refund: boolean;
};

export type BackupStatus = {
  last_backup: string | null;
  last_copy: string | null;
  error: string | null;
  backup_late: boolean;
  copy_late: boolean;
};

export type PrinterDevice = {
  kind: "usb" | "windows" | "serial" | "network";
  target: string;
  name: string;
};

export type PrinterConfig = PrinterDevice & { paper: 58 | 80; cut: boolean; auto_print: boolean };

export type Category = { id: number; name: string };

export type CatalogProduct = {
  id: number;
  category_id: number;
  code: string;
  name: string;
  unit: string;
  /** Kosong bila pengguna tidak punya izin mengelola stok. */
  purchase_price: Money | null;
  selling_price: Money;
  stock: number;
  barcodes: string[];
};

export type Service = {
  id: number;
  name: string;
  price: Money;
  description: string | null;
  is_active: boolean;
};

export type Catalog = { categories: Category[]; products: CatalogProduct[]; services: Service[] };

export type Product = Omit<CatalogProduct, "barcodes" | "purchase_price"> & {
  purchase_price: Money;
  category: string;
  minimum_stock: number;
  is_active: boolean;
  image: string | null;
  /** Ditambahkan dari kasir dan belum dilengkapi. */
  is_incomplete: boolean;
  added_by: string | null;
  created_at: string | null;
};

export type ProductDetail = Product & { barcodes: string[] };

export type Customer = {
  id: number;
  name: string;
  phone: string | null;
  address: string | null;
  vehicles: number;
  sales: number;
};

export type Vehicle = {
  id: number;
  plate_number: string;
  brand: string;
  model: string;
  year: number | null;
  color: string | null;
  notes: string | null;
};

export type CustomerDetail = Customer & {
  vehicle_list: Vehicle[];
  recent_sales: { id: number; invoice_number: string; date: string; total: Money; status: string; refunded: Money }[];
};

export type Supplier = {
  id: number;
  name: string;
  phone: string | null;
  address: string | null;
  email: string | null;
  notes: string | null;
  purchases: number;
};

export type Purchase = {
  id: number;
  invoice_number: string;
  date: string;
  supplier: string;
  user: string;
  total: Money;
  notes: string | null;
};

export type PurchaseDetail = Purchase & {
  items: {
    id: number;
    product: string;
    code: string;
    unit: string;
    quantity: number;
    purchase_price: Money;
    subtotal: Money;
  }[];
};

export type SaleSummary = {
  id: number;
  invoice_number: string;
  date: string;
  customer: string | null;
  vehicle: string | null;
  cashier: string;
  payment_method: string;
  total: Money;
  status: string;
  refunded: Money;
};

export type SaleDetail = {
  id: number;
  invoice_number: string;
  date: string;
  status: string;
  payment_method: string;
  subtotal: Money;
  discount_amount: Money;
  tax_percentage: Money;
  tax_amount: Money;
  total: Money;
  total_cogs: Money | null;
  gross_profit: Money | null;
  amount_paid: Money;
  change_amount: Money;
  notes: string | null;
  cashier: string;
  customer: string | null;
  customer_phone: string | null;
  vehicle: string | null;
  cancelled_at: string | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
  can_cancel: boolean;
  can_return: boolean;
  returns: {
    id: number;
    date: string;
    user: string;
    reason: string;
    refund_method: string;
    total: Money;
    items: { item_name: string; quantity: number; restocked: boolean | null }[];
  }[];
  items: {
    id: number;
    item_type: "product" | "service";
    item_name: string;
    unit: string | null;
    quantity: number;
    unit_price: Money;
    subtotal: Money;
    cogs: Money | null;
    returned: number;
  }[];
};

export type DailySales = { date: string; transactions: number; revenue: Money; profit: Money };

type TopItem = { id: number | null; name: string; quantity: number; revenue: Money };

export type Dashboard = {
  today: { transactions: number; revenue: Money; profit: Money };
  active_products: number;
  active_services: number;
  sales_chart: DailySales[];
  top_products: TopItem[];
  top_services: TopItem[];
  low_stock: {
    id: number;
    name: string;
    category: string;
    stock: number;
    minimum_stock: number;
    unit: string;
  }[];
};

export type SalesReport = {
  start_date: string;
  end_date: string;
  summary: { transactions: number; revenue: Money; cogs: Money; gross_profit: Money; refunded: Money };
  daily_chart: DailySales[];
  returns: {
    id: number;
    sale_id: number;
    invoice_number: string;
    date: string;
    user: string;
    reason: string;
    refund_method: string;
    total: Money;
    gross_profit: Money;
  }[];
  sales: Page<{
    id: number;
    invoice_number: string;
    date: string;
    customer: string | null;
    cashier: string;
    payment_method: string;
    total: Money;
    gross_profit: Money;
  }>;
};

export type ProfitLoss = {
  month: string;
  summary: {
    transactions: number;
    gross_sales: Money;
    discount: Money;
    tax: Money;
    net_sales: Money;
    cogs: Money;
    gross_profit: Money;
    refunded: Money;
  };
  breakdown: { product_revenue: Money; product_cogs: Money; service_revenue: Money };
};

export type StockReport = {
  summary: { products: number; low_stock: number; value: Money };
  products: Page<Omit<Product, "category_id" | "is_active" | "image" | "is_incomplete" | "added_by" | "created_at">>;
};

export type Cashflow = {
  start_date: string;
  end_date: string;
  summary: { cash_in: Money; cash_out: Money; net: Money; refunded: Money; gross_profit: Money; sales: number; purchases: number };
  chart: { date: string; cash_in: Money; cash_out: Money; net: Money }[];
  transactions: {
    id: number;
    kind: "sale" | "purchase" | "return";
    /** Penjualan atau pembelian asal baris ini. */
    link_id: number;
    date: string;
    reference: string;
    party: string | null;
    amount: Money;
    payment_method: string | null;
  }[];
};
