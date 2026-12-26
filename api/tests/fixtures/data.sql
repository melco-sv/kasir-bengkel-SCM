-- Password semua pengguna: rahasia-uji
INSERT INTO users (id, name, email, role, password) VALUES
    (1, 'Pemilik', 'Pemilik@example.com', 'pemilik', '$2y$04$7rIs6wFZLay85yIkIhaBPuZ8jf3o.6X9L0WKQ5ka0bj7vcGPwBpoC'),
    (2, 'Kasir', 'kasir@example.com', 'kasir', '$2y$04$7rIs6wFZLay85yIkIhaBPuZ8jf3o.6X9L0WKQ5ka0bj7vcGPwBpoC');
INSERT INTO categories (id, name, slug) VALUES (1, 'Oli', 'oli');
INSERT INTO products (id, category_id, code, name, purchase_price, selling_price, stock, minimum_stock, deleted_at) VALUES
    (1, 1, 'A', 'Oli A', 60000, 100000, 2, 5, NULL),
    (2, 1, 'B', 'Oli B', 10000, 20000, 9, 5, NULL),
    (3, 1, 'C', 'Oli Dihapus', 10000, 20000, 9, 5, now());
INSERT INTO services (id, name, price) VALUES (1, 'Servis', 50000);
INSERT INTO suppliers (id, name) VALUES (1, 'Pemasok');
INSERT INTO sales (id, invoice_number, date, user_id, subtotal, discount_amount, tax_amount, total, total_cogs, gross_profit, payment_method, status, deleted_at) VALUES
    (1, 'INV-1', '2026-03-01 00:00:00', 1, 100000, 30000, 0, 70000, 60000, 10000, 'cash', 'completed', NULL),
    (2, 'INV-2', '2026-03-31 23:59:59', 1, 50000, 0, 5000, 55000, 0, 50000, 'qris', 'completed', NULL),
    (3, 'INV-3', '2026-04-01 00:00:00', 1, 20000, 0, 0, 20000, 10000, 10000, 'cash', 'completed', NULL),
    (4, 'INV-4', '2026-03-10 10:00:00', 1, 99999, 0, 0, 99999, 0, 99999, 'cash', 'cancelled', NULL),
    (5, 'INV-5', '2026-03-10 10:00:00', 1, 88888, 0, 0, 88888, 0, 88888, 'cash', 'completed', now());
INSERT INTO sale_items (sale_id, item_type, product_id, service_id, item_name, quantity, unit_price, subtotal, cogs) VALUES
    (1, 'product', 1, NULL, 'Oli A', 1, 100000, 100000, 60000),
    (2, 'service', NULL, 1, 'Servis', 1, 50000, 50000, 0),
    (3, 'product', 2, NULL, 'Oli B', 1, 20000, 20000, 10000),
    (4, 'product', 1, NULL, 'Oli A', 1, 99999, 99999, 0);
INSERT INTO purchases (id, invoice_number, date, supplier_id, total, user_id) VALUES
    (1, 'PO-1', '2026-03-31', 1, 40000, 1), (2, 'PO-2', '2026-04-01', 1, 7000, 1);
-- Batch FIFO: Oli A punya dua batch, yang lebih lama lebih murah.
INSERT INTO product_batches (id, product_id, initial_quantity, remaining_quantity, purchase_price, batch_date) VALUES
    (1, 1, 5, 1, 60000, '2026-02-01'), (2, 1, 5, 1, 50000, '2026-01-01'), (3, 2, 9, 9, 10000, '2026-01-01');
INSERT INTO customers (id, name, phone) VALUES (1, 'Budi Santoso', '0812'), (2, 'Ani', NULL);
INSERT INTO vehicles (id, customer_id, plate_number, brand, model) VALUES (1, 1, 'D 1 A', 'Honda', 'Beat');
SELECT setval(pg_get_serial_sequence(t, 'id'), 100) FROM unnest(ARRAY['users', 'categories', 'products', 'services', 'suppliers',
    'sales', 'sale_items', 'purchases', 'product_batches', 'customers', 'vehicles']) AS t;
