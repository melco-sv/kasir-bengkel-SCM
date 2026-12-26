-- Dibuat dari migration Laravel (pg_dump --schema-only). Perbarui setiap kali skema berubah.


CREATE TABLE public.api_sessions (
    token_hash character varying(64) NOT NULL,
    user_id bigint NOT NULL,
    expires_at timestamp(0) with time zone NOT NULL,
    created_at timestamp(0) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE public.cache (
    key character varying(255) NOT NULL,
    value text NOT NULL,
    expiration integer NOT NULL
);

CREATE TABLE public.cache_locks (
    key character varying(255) NOT NULL,
    owner character varying(255) NOT NULL,
    expiration integer NOT NULL
);

CREATE TABLE public.categories (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    slug character varying(255) NOT NULL,
    description text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.categories_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.categories_id_seq OWNED BY public.categories.id;

CREATE TABLE public.customers (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    phone character varying(20),
    address text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

CREATE SEQUENCE public.customers_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.customers_id_seq OWNED BY public.customers.id;

CREATE TABLE public.failed_jobs (
    id bigint NOT NULL,
    uuid character varying(255) NOT NULL,
    connection text NOT NULL,
    queue text NOT NULL,
    payload text NOT NULL,
    exception text NOT NULL,
    failed_at timestamp(0) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE SEQUENCE public.failed_jobs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.failed_jobs_id_seq OWNED BY public.failed_jobs.id;

CREATE TABLE public.job_batches (
    id character varying(255) NOT NULL,
    name character varying(255) NOT NULL,
    total_jobs integer NOT NULL,
    pending_jobs integer NOT NULL,
    failed_jobs integer NOT NULL,
    failed_job_ids text NOT NULL,
    options text,
    cancelled_at integer,
    created_at integer NOT NULL,
    finished_at integer
);

CREATE TABLE public.jobs (
    id bigint NOT NULL,
    queue character varying(255) NOT NULL,
    payload text NOT NULL,
    attempts smallint NOT NULL,
    reserved_at integer,
    available_at integer NOT NULL,
    created_at integer NOT NULL
);

CREATE SEQUENCE public.jobs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.jobs_id_seq OWNED BY public.jobs.id;

CREATE TABLE public.migrations (
    id integer NOT NULL,
    migration character varying(255) NOT NULL,
    batch integer NOT NULL
);

CREATE SEQUENCE public.migrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.migrations_id_seq OWNED BY public.migrations.id;

CREATE TABLE public.password_reset_tokens (
    email character varying(255) NOT NULL,
    token character varying(255) NOT NULL,
    created_at timestamp(0) without time zone
);

CREATE TABLE public.product_barcodes (
    id bigint NOT NULL,
    product_id bigint NOT NULL,
    barcode character varying(255) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.product_barcodes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.product_barcodes_id_seq OWNED BY public.product_barcodes.id;

CREATE TABLE public.product_batches (
    id bigint NOT NULL,
    product_id bigint NOT NULL,
    purchase_item_id bigint,
    initial_quantity integer NOT NULL,
    remaining_quantity integer NOT NULL,
    purchase_price numeric(15,2) NOT NULL,
    batch_date date NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT product_batches_remaining_check CHECK (((remaining_quantity >= 0) AND (remaining_quantity <= initial_quantity)))
);

CREATE SEQUENCE public.product_batches_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.product_batches_id_seq OWNED BY public.product_batches.id;

CREATE TABLE public.products (
    id bigint NOT NULL,
    category_id bigint NOT NULL,
    code character varying(255) NOT NULL,
    name character varying(255) NOT NULL,
    unit character varying(255) DEFAULT 'pcs'::character varying NOT NULL,
    purchase_price numeric(15,2) DEFAULT '0'::numeric NOT NULL,
    selling_price numeric(15,2) DEFAULT '0'::numeric NOT NULL,
    stock integer DEFAULT 0 NOT NULL,
    minimum_stock integer DEFAULT 5 NOT NULL,
    image character varying(255),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    is_incomplete boolean DEFAULT false NOT NULL,
    added_by bigint,
    CONSTRAINT products_stock_check CHECK ((stock >= 0))
);

CREATE SEQUENCE public.products_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.products_id_seq OWNED BY public.products.id;

CREATE TABLE public.purchase_items (
    id bigint NOT NULL,
    purchase_id bigint NOT NULL,
    product_id bigint NOT NULL,
    quantity integer NOT NULL,
    purchase_price numeric(15,2) NOT NULL,
    subtotal numeric(15,2) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.purchase_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.purchase_items_id_seq OWNED BY public.purchase_items.id;

CREATE TABLE public.purchases (
    id bigint NOT NULL,
    invoice_number character varying(255) NOT NULL,
    date date NOT NULL,
    supplier_id bigint NOT NULL,
    total numeric(15,2) DEFAULT '0'::numeric NOT NULL,
    notes text,
    status character varying(255) DEFAULT 'confirmed'::character varying NOT NULL,
    user_id bigint NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    CONSTRAINT purchases_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'confirmed'::character varying])::text[])))
);

CREATE SEQUENCE public.purchases_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.purchases_id_seq OWNED BY public.purchases.id;

CREATE TABLE public.sale_item_batches (
    id bigint NOT NULL,
    sale_item_id bigint NOT NULL,
    product_batch_id bigint NOT NULL,
    quantity_used integer NOT NULL,
    unit_cost numeric(15,2) NOT NULL,
    total_cost numeric(15,2) NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);

CREATE SEQUENCE public.sale_item_batches_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.sale_item_batches_id_seq OWNED BY public.sale_item_batches.id;

CREATE TABLE public.sale_items (
    id bigint NOT NULL,
    sale_id bigint NOT NULL,
    item_type character varying(255) NOT NULL,
    product_id bigint,
    service_id bigint,
    item_name character varying(255) NOT NULL,
    quantity integer NOT NULL,
    unit_price numeric(15,2) NOT NULL,
    subtotal numeric(15,2) NOT NULL,
    cogs numeric(15,2) DEFAULT '0'::numeric NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT sale_items_item_type_check CHECK (((item_type)::text = ANY ((ARRAY['product'::character varying, 'service'::character varying])::text[])))
);

CREATE SEQUENCE public.sale_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.sale_items_id_seq OWNED BY public.sale_items.id;

CREATE TABLE public.sale_return_batches (
    id bigint NOT NULL,
    sale_return_item_id bigint NOT NULL,
    sale_item_batch_id bigint NOT NULL,
    quantity integer NOT NULL,
    CONSTRAINT sale_return_batches_quantity_check CHECK ((quantity > 0))
);

CREATE SEQUENCE public.sale_return_batches_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.sale_return_batches_id_seq OWNED BY public.sale_return_batches.id;

CREATE TABLE public.sale_return_items (
    id bigint NOT NULL,
    sale_return_id bigint NOT NULL,
    sale_item_id bigint NOT NULL,
    quantity integer NOT NULL,
    restocked boolean NOT NULL,
    subtotal numeric(15,2) NOT NULL,
    cogs numeric(15,2) NOT NULL,
    CONSTRAINT sale_return_items_quantity_check CHECK ((quantity > 0))
);

CREATE SEQUENCE public.sale_return_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.sale_return_items_id_seq OWNED BY public.sale_return_items.id;

CREATE TABLE public.sale_returns (
    id bigint NOT NULL,
    sale_id bigint NOT NULL,
    user_id bigint NOT NULL,
    date timestamp(0) without time zone NOT NULL,
    reason character varying(500) NOT NULL,
    refund_method character varying(20) NOT NULL,
    subtotal numeric(15,2) NOT NULL,
    discount_amount numeric(15,2) NOT NULL,
    tax_amount numeric(15,2) NOT NULL,
    total numeric(15,2) NOT NULL,
    total_cogs numeric(15,2) NOT NULL,
    gross_profit numeric(15,2) NOT NULL,
    request_key uuid NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    CONSTRAINT sale_returns_refund_method_check CHECK (((refund_method)::text = ANY ((ARRAY['cash'::character varying, 'qris'::character varying, 'debit'::character varying])::text[])))
);

CREATE SEQUENCE public.sale_returns_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.sale_returns_id_seq OWNED BY public.sale_returns.id;

CREATE TABLE public.sales (
    id bigint NOT NULL,
    invoice_number character varying(255) NOT NULL,
    date timestamp(0) without time zone NOT NULL,
    customer_id bigint,
    vehicle_id bigint,
    user_id bigint NOT NULL,
    subtotal numeric(15,2) DEFAULT '0'::numeric NOT NULL,
    discount_amount numeric(15,2) DEFAULT '0'::numeric NOT NULL,
    tax_percentage numeric(5,2) DEFAULT '0'::numeric NOT NULL,
    tax_amount numeric(15,2) DEFAULT '0'::numeric NOT NULL,
    total numeric(15,2) DEFAULT '0'::numeric NOT NULL,
    total_cogs numeric(15,2) DEFAULT '0'::numeric NOT NULL,
    gross_profit numeric(15,2) DEFAULT '0'::numeric NOT NULL,
    amount_paid numeric(15,2) DEFAULT '0'::numeric NOT NULL,
    change_amount numeric(15,2) DEFAULT '0'::numeric NOT NULL,
    payment_method character varying(255) DEFAULT 'cash'::character varying NOT NULL,
    status character varying(255) DEFAULT 'completed'::character varying NOT NULL,
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone,
    checkout_key uuid,
    cancelled_at timestamp(0) without time zone,
    cancelled_by bigint,
    cancel_reason character varying(500),
    CONSTRAINT sales_payment_method_check CHECK (((payment_method)::text = ANY ((ARRAY['cash'::character varying, 'qris'::character varying, 'debit'::character varying])::text[]))),
    CONSTRAINT sales_status_check CHECK (((status)::text = ANY ((ARRAY['completed'::character varying, 'cancelled'::character varying])::text[])))
);

CREATE SEQUENCE public.sales_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.sales_id_seq OWNED BY public.sales.id;

CREATE TABLE public.services (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    price numeric(15,2) DEFAULT '0'::numeric NOT NULL,
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

CREATE SEQUENCE public.services_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.services_id_seq OWNED BY public.services.id;

CREATE TABLE public.sessions (
    id character varying(255) NOT NULL,
    user_id bigint,
    ip_address character varying(45),
    user_agent text,
    payload text NOT NULL,
    last_activity integer NOT NULL
);

CREATE TABLE public.suppliers (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    phone character varying(20),
    address text,
    email character varying(255),
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

CREATE SEQUENCE public.suppliers_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.suppliers_id_seq OWNED BY public.suppliers.id;

CREATE TABLE public.users (
    id bigint NOT NULL,
    name character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    email_verified_at timestamp(0) without time zone,
    password character varying(255) NOT NULL,
    remember_token character varying(100),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    role character varying(20) DEFAULT 'kasir'::character varying NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    can_manage_stock boolean DEFAULT false NOT NULL,
    can_view_reports boolean DEFAULT false NOT NULL,
    can_refund boolean DEFAULT false NOT NULL,
    CONSTRAINT users_role_check CHECK (((role)::text = ANY ((ARRAY['pemilik'::character varying, 'kasir'::character varying])::text[])))
);

CREATE SEQUENCE public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;

CREATE TABLE public.vehicles (
    id bigint NOT NULL,
    customer_id bigint NOT NULL,
    plate_number character varying(255) NOT NULL,
    brand character varying(255) NOT NULL,
    model character varying(255) NOT NULL,
    year integer,
    color character varying(255),
    notes text,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);

CREATE SEQUENCE public.vehicles_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.vehicles_id_seq OWNED BY public.vehicles.id;

ALTER TABLE ONLY public.categories ALTER COLUMN id SET DEFAULT nextval('public.categories_id_seq'::regclass);

ALTER TABLE ONLY public.customers ALTER COLUMN id SET DEFAULT nextval('public.customers_id_seq'::regclass);

ALTER TABLE ONLY public.failed_jobs ALTER COLUMN id SET DEFAULT nextval('public.failed_jobs_id_seq'::regclass);

ALTER TABLE ONLY public.jobs ALTER COLUMN id SET DEFAULT nextval('public.jobs_id_seq'::regclass);

ALTER TABLE ONLY public.migrations ALTER COLUMN id SET DEFAULT nextval('public.migrations_id_seq'::regclass);

ALTER TABLE ONLY public.product_barcodes ALTER COLUMN id SET DEFAULT nextval('public.product_barcodes_id_seq'::regclass);

ALTER TABLE ONLY public.product_batches ALTER COLUMN id SET DEFAULT nextval('public.product_batches_id_seq'::regclass);

ALTER TABLE ONLY public.products ALTER COLUMN id SET DEFAULT nextval('public.products_id_seq'::regclass);

ALTER TABLE ONLY public.purchase_items ALTER COLUMN id SET DEFAULT nextval('public.purchase_items_id_seq'::regclass);

ALTER TABLE ONLY public.purchases ALTER COLUMN id SET DEFAULT nextval('public.purchases_id_seq'::regclass);

ALTER TABLE ONLY public.sale_item_batches ALTER COLUMN id SET DEFAULT nextval('public.sale_item_batches_id_seq'::regclass);

ALTER TABLE ONLY public.sale_items ALTER COLUMN id SET DEFAULT nextval('public.sale_items_id_seq'::regclass);

ALTER TABLE ONLY public.sale_return_batches ALTER COLUMN id SET DEFAULT nextval('public.sale_return_batches_id_seq'::regclass);

ALTER TABLE ONLY public.sale_return_items ALTER COLUMN id SET DEFAULT nextval('public.sale_return_items_id_seq'::regclass);

ALTER TABLE ONLY public.sale_returns ALTER COLUMN id SET DEFAULT nextval('public.sale_returns_id_seq'::regclass);

ALTER TABLE ONLY public.sales ALTER COLUMN id SET DEFAULT nextval('public.sales_id_seq'::regclass);

ALTER TABLE ONLY public.services ALTER COLUMN id SET DEFAULT nextval('public.services_id_seq'::regclass);

ALTER TABLE ONLY public.suppliers ALTER COLUMN id SET DEFAULT nextval('public.suppliers_id_seq'::regclass);

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);

ALTER TABLE ONLY public.vehicles ALTER COLUMN id SET DEFAULT nextval('public.vehicles_id_seq'::regclass);

ALTER TABLE ONLY public.api_sessions
    ADD CONSTRAINT api_sessions_pkey PRIMARY KEY (token_hash);

ALTER TABLE ONLY public.cache_locks
    ADD CONSTRAINT cache_locks_pkey PRIMARY KEY (key);

ALTER TABLE ONLY public.cache
    ADD CONSTRAINT cache_pkey PRIMARY KEY (key);

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_slug_unique UNIQUE (slug);

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.failed_jobs
    ADD CONSTRAINT failed_jobs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.failed_jobs
    ADD CONSTRAINT failed_jobs_uuid_unique UNIQUE (uuid);

ALTER TABLE ONLY public.job_batches
    ADD CONSTRAINT job_batches_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.jobs
    ADD CONSTRAINT jobs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.migrations
    ADD CONSTRAINT migrations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (email);

ALTER TABLE ONLY public.product_barcodes
    ADD CONSTRAINT product_barcodes_barcode_unique UNIQUE (barcode);

ALTER TABLE ONLY public.product_barcodes
    ADD CONSTRAINT product_barcodes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.product_batches
    ADD CONSTRAINT product_batches_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_code_unique UNIQUE (code);

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.purchase_items
    ADD CONSTRAINT purchase_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_invoice_number_unique UNIQUE (invoice_number);

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sale_item_batches
    ADD CONSTRAINT sale_item_batches_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sale_items
    ADD CONSTRAINT sale_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sale_return_batches
    ADD CONSTRAINT sale_return_batches_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sale_return_items
    ADD CONSTRAINT sale_return_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sale_returns
    ADD CONSTRAINT sale_returns_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sale_returns
    ADD CONSTRAINT sale_returns_request_key_unique UNIQUE (request_key);

ALTER TABLE ONLY public.sales
    ADD CONSTRAINT sales_checkout_key_unique UNIQUE (checkout_key);

ALTER TABLE ONLY public.sales
    ADD CONSTRAINT sales_invoice_number_unique UNIQUE (invoice_number);

ALTER TABLE ONLY public.sales
    ADD CONSTRAINT sales_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.services
    ADD CONSTRAINT services_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.suppliers
    ADD CONSTRAINT suppliers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_unique UNIQUE (email);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.vehicles
    ADD CONSTRAINT vehicles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.vehicles
    ADD CONSTRAINT vehicles_plate_number_unique UNIQUE (plate_number);

CREATE INDEX api_sessions_expires_at_index ON public.api_sessions USING btree (expires_at);

CREATE INDEX cache_expiration_index ON public.cache USING btree (expiration);

CREATE INDEX cache_locks_expiration_index ON public.cache_locks USING btree (expiration);

CREATE INDEX customers_phone_index ON public.customers USING btree (phone);

CREATE INDEX jobs_queue_index ON public.jobs USING btree (queue);

CREATE INDEX product_barcodes_product_id_barcode_index ON public.product_barcodes USING btree (product_id, barcode);

CREATE INDEX product_batches_product_id_remaining_quantity_batch_date_index ON public.product_batches USING btree (product_id, remaining_quantity, batch_date);

CREATE INDEX product_batches_purchase_item_id_index ON public.product_batches USING btree (purchase_item_id);

CREATE INDEX products_category_id_index ON public.products USING btree (category_id);

CREATE INDEX products_code_is_active_index ON public.products USING btree (code, is_active);

CREATE INDEX purchase_items_product_id_index ON public.purchase_items USING btree (product_id);

CREATE INDEX purchase_items_purchase_id_index ON public.purchase_items USING btree (purchase_id);

CREATE INDEX purchases_date_supplier_id_index ON public.purchases USING btree (date, supplier_id);

CREATE INDEX sale_item_batches_product_batch_id_index ON public.sale_item_batches USING btree (product_batch_id);

CREATE INDEX sale_item_batches_sale_item_id_index ON public.sale_item_batches USING btree (sale_item_id);

CREATE INDEX sale_items_product_id_item_type_index ON public.sale_items USING btree (product_id, item_type);

CREATE INDEX sale_items_sale_id_index ON public.sale_items USING btree (sale_id);

CREATE INDEX sale_return_batches_sale_item_batch_id_index ON public.sale_return_batches USING btree (sale_item_batch_id);

CREATE INDEX sale_return_batches_sale_return_item_id_index ON public.sale_return_batches USING btree (sale_return_item_id);

CREATE INDEX sale_return_items_sale_item_id_index ON public.sale_return_items USING btree (sale_item_id);

CREATE INDEX sale_return_items_sale_return_id_index ON public.sale_return_items USING btree (sale_return_id);

CREATE INDEX sale_returns_date_index ON public.sale_returns USING btree (date);

CREATE INDEX sale_returns_sale_id_index ON public.sale_returns USING btree (sale_id);

CREATE INDEX sales_customer_id_index ON public.sales USING btree (customer_id);

CREATE INDEX sales_date_status_index ON public.sales USING btree (date, status);

CREATE INDEX sales_user_id_index ON public.sales USING btree (user_id);

CREATE INDEX sessions_last_activity_index ON public.sessions USING btree (last_activity);

CREATE INDEX sessions_user_id_index ON public.sessions USING btree (user_id);

CREATE INDEX vehicles_customer_id_index ON public.vehicles USING btree (customer_id);

CREATE INDEX vehicles_plate_number_index ON public.vehicles USING btree (plate_number);

ALTER TABLE ONLY public.api_sessions
    ADD CONSTRAINT api_sessions_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.product_barcodes
    ADD CONSTRAINT product_barcodes_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.product_batches
    ADD CONSTRAINT product_batches_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.product_batches
    ADD CONSTRAINT product_batches_purchase_item_id_foreign FOREIGN KEY (purchase_item_id) REFERENCES public.purchase_items(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_added_by_foreign FOREIGN KEY (added_by) REFERENCES public.users(id);

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_category_id_foreign FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.purchase_items
    ADD CONSTRAINT purchase_items_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.purchase_items
    ADD CONSTRAINT purchase_items_purchase_id_foreign FOREIGN KEY (purchase_id) REFERENCES public.purchases(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_supplier_id_foreign FOREIGN KEY (supplier_id) REFERENCES public.suppliers(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.purchases
    ADD CONSTRAINT purchases_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.sale_item_batches
    ADD CONSTRAINT sale_item_batches_product_batch_id_foreign FOREIGN KEY (product_batch_id) REFERENCES public.product_batches(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.sale_item_batches
    ADD CONSTRAINT sale_item_batches_sale_item_id_foreign FOREIGN KEY (sale_item_id) REFERENCES public.sale_items(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.sale_items
    ADD CONSTRAINT sale_items_product_id_foreign FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.sale_items
    ADD CONSTRAINT sale_items_sale_id_foreign FOREIGN KEY (sale_id) REFERENCES public.sales(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.sale_items
    ADD CONSTRAINT sale_items_service_id_foreign FOREIGN KEY (service_id) REFERENCES public.services(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.sale_return_batches
    ADD CONSTRAINT sale_return_batches_sale_item_batch_id_foreign FOREIGN KEY (sale_item_batch_id) REFERENCES public.sale_item_batches(id);

ALTER TABLE ONLY public.sale_return_batches
    ADD CONSTRAINT sale_return_batches_sale_return_item_id_foreign FOREIGN KEY (sale_return_item_id) REFERENCES public.sale_return_items(id);

ALTER TABLE ONLY public.sale_return_items
    ADD CONSTRAINT sale_return_items_sale_item_id_foreign FOREIGN KEY (sale_item_id) REFERENCES public.sale_items(id);

ALTER TABLE ONLY public.sale_return_items
    ADD CONSTRAINT sale_return_items_sale_return_id_foreign FOREIGN KEY (sale_return_id) REFERENCES public.sale_returns(id);

ALTER TABLE ONLY public.sale_returns
    ADD CONSTRAINT sale_returns_sale_id_foreign FOREIGN KEY (sale_id) REFERENCES public.sales(id);

ALTER TABLE ONLY public.sale_returns
    ADD CONSTRAINT sale_returns_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id);

ALTER TABLE ONLY public.sales
    ADD CONSTRAINT sales_cancelled_by_foreign FOREIGN KEY (cancelled_by) REFERENCES public.users(id);

ALTER TABLE ONLY public.sales
    ADD CONSTRAINT sales_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.sales
    ADD CONSTRAINT sales_user_id_foreign FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.sales
    ADD CONSTRAINT sales_vehicle_id_foreign FOREIGN KEY (vehicle_id) REFERENCES public.vehicles(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.vehicles
    ADD CONSTRAINT vehicles_customer_id_foreign FOREIGN KEY (customer_id) REFERENCES public.customers(id) ON DELETE CASCADE;

