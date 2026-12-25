<template>
    <div class="min-h-screen bg-gray-100 flex flex-col">
        <!-- Tab Multi Cart -->
        <div
            class="bg-white border-b border-gray-200 flex items-center gap-1 px-4 py-2 overflow-x-auto"
        >
            <button
                v-for="c in cart.all_carts"
                :key="c.id"
                @click="switchToCart(c.id)"
                class="flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all border"
                :class="
                    c.is_active
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-blue-300'
                "
            >
                <span>{{ c.label }}</span>
                <span
                    v-if="c.item_count > 0"
                    class="text-xs px-1.5 py-0.5 rounded-full"
                    :class="
                        c.is_active
                            ? 'bg-blue-500 text-white'
                            : 'bg-gray-100 text-gray-500'
                    "
                >
                    {{ c.item_count }}
                </span>
                <span
                    v-if="!c.is_active && cart.all_carts.length > 1"
                    @click.stop="deleteCart(c.id)"
                    class="ml-1 hover:text-red-400 text-gray-300 text-xs"
                    >✕</span
                >
            </button>

            <!-- Tombol tambah cart baru -->
            <button
                @click="addNewCart"
                class="flex-shrink-0 w-8 h-8 rounded-xl border-2 border-dashed border-gray-300 hover:border-blue-400 hover:text-blue-500 flex items-center justify-center text-gray-400 text-lg font-bold transition-colors"
                title="Tambah order baru"
            >
                +
            </button>
        </div>

        <!-- Header navigasi -->
        <div class="h-14 bg-white shadow-sm flex items-center px-4 gap-4 z-10">
            <Link
                :href="route('dashboard')"
                class="text-gray-400 hover:text-gray-600"
            >
                <svg
                    class="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M15 19l-7-7 7-7"
                    />
                </svg>
            </Link>
            <span class="font-semibold text-gray-800">Point of Sale</span>
            <div class="ml-auto flex items-center gap-3">
                <span class="text-sm text-gray-500">{{ currentTime }}</span>
                <button
                    v-if="cart.items.length > 0"
                    @click="confirmClearCart"
                    class="text-sm text-red-500 hover:text-red-700 px-3 py-1.5 rounded-lg hover:bg-red-50"
                >
                    Bersihkan
                </button>
            </div>
        </div>

        <!-- Konten utama -->
        <div class="flex-1 flex overflow-hidden">
            <!-- LEFT: KERANJANG -->
            <div
                class="flex-1 flex flex-col overflow-hidden bg-white border-r border-gray-200"
            >
                <!-- Customer search -->
                <div class="p-4 border-b border-gray-100">
                    <div class="relative">
                        <input
                            v-model="customerSearch"
                            type="text"
                            placeholder="Cari pelanggan (opsional)..."
                            class="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                            @input="searchCustomers"
                            @focus="showCustomerDropdown = true"
                            @blur="
                                setTimeout(
                                    () => (showCustomerDropdown = false),
                                    200,
                                )
                            "
                        />
                        <svg
                            class="absolute left-3 top-2.5 w-4 h-4 text-gray-400"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                            />
                        </svg>
                        <div
                            v-if="selectedCustomer"
                            class="absolute right-2 top-1.5"
                        >
                            <span
                                class="flex items-center gap-1 bg-blue-100 text-blue-700 text-xs px-2 py-1 rounded-lg"
                            >
                                {{ selectedCustomer.name }}
                                <button
                                    @click="removeCustomer"
                                    class="ml-1 hover:text-blue-900"
                                >
                                    ✕
                                </button>
                            </span>
                        </div>
                        <div
                            v-if="
                                showCustomerDropdown &&
                                customerResults.length > 0
                            "
                            class="absolute z-20 top-full mt-1 left-0 right-0 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden"
                        >
                            <button
                                v-for="c in customerResults"
                                :key="c.id"
                                class="w-full text-left px-4 py-2.5 hover:bg-gray-50 flex items-center justify-between"
                                @mousedown="selectCustomer(c)"
                            >
                                <span
                                    class="text-sm font-medium text-gray-800"
                                    >{{ c.name }}</span
                                >
                                <span class="text-xs text-gray-400">{{
                                    c.phone
                                }}</span>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Cart Items (versi dengan custom price) -->
                <div class="flex-1 overflow-y-auto p-4 space-y-2">
                    <div
                        v-if="cart.items.length === 0"
                        class="flex flex-col items-center justify-center h-full text-gray-300"
                    >
                        <svg
                            class="w-16 h-16 mb-3"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="1.5"
                                d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
                            />
                        </svg>
                        <p class="text-sm">Keranjang kosong</p>
                        <p class="text-xs mt-1">
                            Pilih produk atau jasa di kanan
                        </p>
                    </div>

                    <div
                        v-for="item in cart.items"
                        :key="item.key"
                        class="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-gray-200 transition-colors group"
                    >
                        <div
                            class="w-10 h-10 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0"
                            :class="
                                item.type === 'product'
                                    ? 'bg-blue-50 text-blue-600'
                                    : 'bg-green-50 text-green-600'
                            "
                        >
                            {{ item.type === "product" ? "P" : "J" }}
                        </div>

                        <div class="flex-1 min-w-0">
                            <p
                                class="text-sm font-medium text-gray-900 truncate"
                            >
                                {{ item.name }}
                            </p>
                            <div class="flex items-center gap-2 mt-0.5">
                                <button
                                    v-if="item.type === 'product'"
                                    @click="openPriceEdit(item)"
                                    class="text-xs flex items-center gap-1 hover:text-blue-600 transition-colors"
                                    :class="
                                        item.is_custom_price
                                            ? 'text-orange-500 font-semibold'
                                            : 'text-gray-400'
                                    "
                                >
                                    {{ formatCurrency(item.price) }}
                                    <span
                                        v-if="item.is_custom_price"
                                        class="text-orange-400"
                                        >✎</span
                                    >
                                    <span
                                        v-else
                                        class="opacity-0 group-hover:opacity-100 text-blue-400"
                                        >✎</span
                                    >
                                </button>
                                <span v-else class="text-xs text-gray-400">{{
                                    formatCurrency(item.price)
                                }}</span>
                                <span
                                    v-if="item.is_custom_price"
                                    class="text-xs px-1.5 py-0.5 bg-orange-100 text-orange-600 rounded-full"
                                    >custom</span
                                >
                            </div>
                        </div>

                        <div class="flex items-center gap-1 flex-shrink-0">
                            <button
                                @click="
                                    updateQuantity(item.key, item.quantity - 1)
                                "
                                class="w-7 h-7 rounded-lg bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600"
                            >
                                −
                            </button>
                            <input
                                :value="item.quantity"
                                type="number"
                                min="1"
                                class="w-12 text-center text-sm font-semibold border border-gray-200 rounded-lg py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                @change="
                                    updateQuantity(
                                        item.key,
                                        parseInt($event.target.value) || 1,
                                    )
                                "
                            />
                            <button
                                @click="
                                    updateQuantity(item.key, item.quantity + 1)
                                "
                                class="w-7 h-7 rounded-lg bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600"
                            >
                                +
                            </button>
                        </div>

                        <div class="text-right flex-shrink-0 w-24">
                            <p class="text-sm font-semibold text-gray-900">
                                {{ formatCurrency(item.subtotal) }}
                            </p>
                            <p
                                v-if="
                                    item.is_custom_price && item.original_price
                                "
                                class="text-xs text-gray-400 line-through"
                            >
                                {{
                                    formatCurrency(
                                        item.original_price * item.quantity,
                                    )
                                }}
                            </p>
                        </div>

                        <button
                            @click="removeItem(item.key)"
                            class="opacity-0 group-hover:opacity-100 w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center text-red-400 transition-all"
                        >
                            ✕
                        </button>
                    </div>
                </div>

                <!-- Totals -->
                <div class="border-t border-gray-100 p-4 space-y-2 bg-gray-50">
                    <div class="flex justify-between text-sm text-gray-600">
                        <span>Subtotal</span
                        ><span>{{ formatCurrency(cart.subtotal) }}</span>
                    </div>
                    <div
                        class="flex items-center justify-between text-sm text-gray-600"
                    >
                        <span>Diskon (Rp)</span>
                        <input
                            v-model.number="discountInput"
                            type="number"
                            min="0"
                            class="w-32 text-right text-sm border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            @blur="applyDiscount"
                        />
                    </div>
                    <div
                        class="flex items-center justify-between text-sm text-gray-600"
                    >
                        <span>Pajak (%)</span>
                        <input
                            v-model.number="taxInput"
                            type="number"
                            min="0"
                            max="100"
                            class="w-32 text-right text-sm border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            @blur="applyTax"
                        />
                    </div>
                    <div
                        v-if="cart.tax_amount > 0"
                        class="flex justify-between text-sm text-gray-500"
                    >
                        <span>Nilai Pajak</span
                        ><span>{{ formatCurrency(cart.tax_amount) }}</span>
                    </div>
                    <div
                        class="flex justify-between text-base font-bold text-gray-900 pt-2 border-t border-gray-200"
                    >
                        <span>Total</span>
                        <span class="text-blue-600">{{
                            formatCurrency(cart.total)
                        }}</span>
                    </div>
                </div>
            </div>

            <!-- RIGHT: INPUT PANEL -->
            <div class="w-96 flex flex-col bg-gray-50 overflow-y-auto">
                <!-- Scan Barcode -->
                <div class="p-4 bg-white border-b border-gray-100">
                    <label
                        class="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2"
                    >
                        Scan Barcode
                        <span class="ml-2 text-gray-300 font-normal normal-case"
                            >[F1] Fokus</span
                        >
                    </label>
                    <div class="flex gap-2">
                        <input
                            ref="scanInputRef"
                            v-model="barcodeInput"
                            type="text"
                            placeholder="Scan atau ketik kode..."
                            class="flex-1 px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                            @keydown.enter.prevent="processScan"
                            autocomplete="off"
                        />
                        <button
                            @click="processScan"
                            class="px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors"
                        >
                            Cari
                        </button>
                    </div>
                    <p v-if="scanError" class="text-xs text-red-500 mt-1.5">
                        {{ scanError }}
                    </p>
                </div>

                <!-- PRODUK dengan filter kategori & search -->
                <div class="p-4 border-b border-gray-100 bg-white">
                    <div class="flex items-center justify-between mb-3">
                        <p
                            class="text-xs font-semibold text-gray-500 uppercase tracking-wider"
                        >
                            Produk
                        </p>
                    </div>

                    <!-- Search produk -->
                    <input
                        v-model="productSearch"
                        type="text"
                        placeholder="Cari produk..."
                        class="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 mb-2"
                    />

                    <!-- Filter kategori -->
                    <div class="flex gap-1.5 flex-wrap mb-3">
                        <button
                            @click="selectedCategory = null"
                            class="px-2.5 py-1 rounded-full text-xs font-medium transition-colors"
                            :class="
                                selectedCategory === null
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            "
                        >
                            Semua
                        </button>
                        <button
                            v-for="cat in categories"
                            :key="cat.id"
                            @click="selectedCategory = cat.id"
                            class="px-2.5 py-1 rounded-full text-xs font-medium transition-colors"
                            :class="
                                selectedCategory === cat.id
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                            "
                        >
                            {{ cat.name }}
                        </button>
                    </div>

                    <!-- Daftar produk -->
                    <div class="space-y-1.5 max-h-64 overflow-y-auto">
                        <button
                            v-for="product in filteredProducts"
                            :key="product.id"
                            @click="addProduct(product)"
                            :disabled="product.stock <= 0"
                            class="w-full flex items-center justify-between p-2.5 rounded-xl border transition-colors text-left"
                            :class="
                                product.stock <= 0
                                    ? 'border-gray-100 bg-gray-50 opacity-50 cursor-not-allowed'
                                    : 'border-gray-100 hover:border-blue-200 hover:bg-blue-50 cursor-pointer'
                            "
                        >
                            <div class="min-w-0 flex-1">
                                <p
                                    class="text-sm font-medium text-gray-800 truncate"
                                >
                                    {{ product.name }}
                                </p>
                                <p class="text-xs text-gray-400">
                                    Stok: {{ product.stock }} {{ product.unit }}
                                </p>
                            </div>
                            <div class="text-right ml-2 flex-shrink-0">
                                <p class="text-sm font-semibold text-blue-600">
                                    {{ formatCurrency(product.selling_price) }}
                                </p>
                                <p
                                    v-if="product.stock <= 0"
                                    class="text-xs text-red-400"
                                >
                                    Habis
                                </p>
                            </div>
                        </button>
                        <p
                            v-if="filteredProducts.length === 0"
                            class="text-xs text-gray-400 text-center py-4"
                        >
                            Tidak ada produk ditemukan
                        </p>
                    </div>
                </div>

                <!-- JASA -->
                <div class="p-4 border-b border-gray-100 bg-white mt-2">
                    <p
                        class="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3"
                    >
                        Jasa
                    </p>
                    <div class="space-y-1.5">
                        <button
                            v-for="svc in services"
                            :key="svc.id"
                            @click="addService(svc.id)"
                            class="w-full flex items-center justify-between p-2.5 rounded-xl border border-gray-100 hover:border-green-200 hover:bg-green-50 transition-colors text-left"
                        >
                            <span class="text-sm font-medium text-gray-700">{{
                                svc.name
                            }}</span>
                            <span
                                class="text-sm font-semibold text-green-600"
                                >{{ formatCurrency(svc.price) }}</span
                            >
                        </button>
                    </div>
                </div>

                <!-- Pembayaran -->
                <div class="p-4 border-b border-gray-100 bg-white mt-2">
                    <p
                        class="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2"
                    >
                        Pembayaran
                    </p>
                    <div class="grid grid-cols-3 gap-2">
                        <button
                            v-for="method in paymentMethods"
                            :key="method.value"
                            @click="paymentMethod = method.value"
                            class="py-2.5 px-2 rounded-xl border-2 text-xs font-semibold transition-all text-center"
                            :class="
                                paymentMethod === method.value
                                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                                    : 'border-gray-200 text-gray-500 hover:border-gray-300'
                            "
                        >
                            <div class="text-lg mb-0.5">{{ method.icon }}</div>
                            {{ method.label }}
                        </button>
                    </div>
                    <div v-if="paymentMethod === 'cash'" class="mt-3 space-y-2">
                        <div class="flex items-center gap-2">
                            <label
                                class="text-xs text-gray-500 w-16 flex-shrink-0"
                                >Dibayar</label
                            >
                            <input
                                v-model.number="amountPaid"
                                type="number"
                                :min="cart.total"
                                class="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                        <div
                            v-if="amountPaid >= cart.total && cart.total > 0"
                            class="flex justify-between text-sm"
                        >
                            <span class="text-gray-500">Kembalian</span>
                            <span class="font-bold text-green-600">{{
                                formatCurrency(amountPaid - cart.total)
                            }}</span>
                        </div>
                        <div class="grid grid-cols-3 gap-1.5">
                            <button
                                v-for="quick in quickAmounts"
                                :key="quick"
                                @click="amountPaid = quick"
                                class="py-1.5 text-xs rounded-lg border border-gray-200 hover:bg-gray-50 font-medium text-gray-600"
                            >
                                {{ formatCurrencyShort(quick) }}
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Checkout -->
                <div class="p-4 mt-auto">
                    <button
                        @click="openCheckoutConfirm"
                        :disabled="cart.items.length === 0 || isProcessing"
                        class="w-full py-4 rounded-2xl font-bold text-white transition-all text-base"
                        :class="
                            cart.items.length > 0 && !isProcessing
                                ? 'bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-200'
                                : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                        "
                    >
                        {{
                            isProcessing
                                ? "Memproses..."
                                : `Bayar ${formatCurrency(cart.total)}`
                        }}
                    </button>
                </div>
            </div>
        </div>

        <!-- Modal Checkout -->
        <Modal
            :show="showCheckoutModal"
            title="Konfirmasi Pembayaran"
            @close="showCheckoutModal = false"
        >
            <div class="space-y-4">
                <div class="bg-gray-50 rounded-xl p-4 space-y-2">
                    <div class="flex justify-between text-sm">
                        <span class="text-gray-500">Total Items</span>
                        <span>{{ cart.items.length }} item</span>
                    </div>
                    <div class="flex justify-between text-sm">
                        <span class="text-gray-500">Subtotal</span>
                        <span>{{ formatCurrency(cart.subtotal) }}</span>
                    </div>
                    <div
                        v-if="cart.discount_amount > 0"
                        class="flex justify-between text-sm text-red-600"
                    >
                        <span>Diskon</span
                        ><span
                            >-{{ formatCurrency(cart.discount_amount) }}</span
                        >
                    </div>
                    <div
                        v-if="cart.tax_amount > 0"
                        class="flex justify-between text-sm"
                    >
                        <span class="text-gray-500">Pajak</span
                        ><span>{{ formatCurrency(cart.tax_amount) }}</span>
                    </div>
                    <div
                        class="flex justify-between font-bold text-base pt-2 border-t border-gray-200"
                    >
                        <span>Total Bayar</span>
                        <span class="text-blue-600">{{
                            formatCurrency(cart.total)
                        }}</span>
                    </div>
                    <div
                        v-if="paymentMethod === 'cash'"
                        class="flex justify-between text-sm text-green-600"
                    >
                        <span>Kembalian</span>
                        <span class="font-semibold">{{
                            formatCurrency(Math.max(0, amountPaid - cart.total))
                        }}</span>
                    </div>
                </div>
                <div class="flex items-center gap-3 p-3 bg-blue-50 rounded-xl">
                    <span class="text-2xl">{{
                        paymentMethods.find((m) => m.value === paymentMethod)
                            ?.icon
                    }}</span>
                    <p class="text-sm font-semibold text-gray-800">
                        {{
                            paymentMethods.find(
                                (m) => m.value === paymentMethod,
                            )?.label
                        }}
                    </p>
                </div>
                <div class="flex gap-3">
                    <button
                        @click="showCheckoutModal = false"
                        class="flex-1 py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-600"
                    >
                        Batal
                    </button>
                    <button
                        @click="processCheckout"
                        :disabled="isProcessing"
                        class="flex-1 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                    >
                        {{
                            isProcessing ? "Memproses..." : "Proses Pembayaran"
                        }}
                    </button>
                </div>
            </div>
        </Modal>

        <!-- Modal Edit Harga (terpisah) -->
        <div
            v-if="showPriceModal"
            class="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
            <div
                class="absolute inset-0 bg-black/40"
                @click="showPriceModal = false"
            />
            <div
                class="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
            >
                <div
                    class="flex items-center justify-between px-6 py-4 border-b border-gray-100"
                >
                    <div>
                        <h2 class="text-base font-bold text-gray-900">
                            Edit Harga
                        </h2>
                        <p
                            class="text-xs text-gray-400 mt-0.5 truncate max-w-48"
                        >
                            {{ editingItem?.name }}
                        </p>
                    </div>
                    <button
                        @click="showPriceModal = false"
                        class="text-gray-400 hover:text-gray-600"
                    >
                        ✕
                    </button>
                </div>

                <div class="p-6 space-y-4">
                    <!-- Info harga modal -->
                    <div class="grid grid-cols-2 gap-3">
                        <div class="bg-gray-50 rounded-xl p-3">
                            <p class="text-xs text-gray-400">
                                Harga Modal (HPP)
                            </p>
                            <p class="text-base font-bold text-gray-900 mt-0.5">
                                {{ formatCurrency(editingItem?.modal_price) }}
                            </p>
                        </div>
                        <div class="bg-blue-50 rounded-xl p-3">
                            <p class="text-xs text-blue-400">Harga Normal</p>
                            <p class="text-base font-bold text-blue-700 mt-0.5">
                                {{
                                    formatCurrency(editingItem?.original_price)
                                }}
                            </p>
                        </div>
                    </div>

                    <!-- Input harga custom -->
                    <div>
                        <label
                            class="block text-xs font-medium text-gray-600 mb-1.5"
                        >
                            Harga Jual (Qty: {{ editingItem?.quantity }})
                        </label>
                        <input
                            v-model.number="customPriceInput"
                            type="number"
                            min="0"
                            class="w-full px-4 py-3 text-lg font-bold border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-right"
                            @focus="$event.target.select()"
                        />
                    </div>

                    <!-- Margin indicator -->
                    <div
                        v-if="editingItem?.modal_price > 0"
                        class="flex items-center justify-between p-3 rounded-xl"
                        :class="{
                            'bg-red-50': parseFloat(marginPercent) < 0,
                            'bg-orange-50':
                                parseFloat(marginPercent) >= 0 &&
                                parseFloat(marginPercent) < 10,
                            'bg-yellow-50':
                                parseFloat(marginPercent) >= 10 &&
                                parseFloat(marginPercent) < 20,
                            'bg-green-50': parseFloat(marginPercent) >= 20,
                        }"
                    >
                        <div>
                            <p class="text-xs text-gray-500">Margin</p>
                            <p class="text-xl font-bold" :class="marginColor">
                                {{ marginPercent }}%
                            </p>
                        </div>
                        <div class="text-right">
                            <p class="text-xs text-gray-500">Untung per item</p>
                            <p
                                class="text-sm font-semibold"
                                :class="marginColor"
                            >
                                {{
                                    formatCurrency(
                                        customPriceInput -
                                            (editingItem?.modal_price || 0),
                                    )
                                }}
                            </p>
                        </div>
                        <div class="text-right">
                            <p class="text-xs text-gray-500">Total untung</p>
                            <p
                                class="text-sm font-semibold"
                                :class="marginColor"
                            >
                                {{
                                    formatCurrency(
                                        (customPriceInput -
                                            (editingItem?.modal_price || 0)) *
                                            (editingItem?.quantity || 1),
                                    )
                                }}
                            </p>
                        </div>
                    </div>

                    <!-- Warning jika di bawah modal -->
                    <div
                        v-if="parseFloat(marginPercent) < 0"
                        class="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-xl"
                    >
                        <span class="text-red-500 text-lg">⚠</span>
                        <p class="text-xs text-red-600 font-medium">
                            Harga di bawah modal! Akan rugi
                            {{
                                formatCurrency(
                                    (editingItem?.modal_price -
                                        customPriceInput) *
                                        editingItem?.quantity,
                                )
                            }}
                        </p>
                    </div>

                    <!-- Quick price buttons -->
                    <div
                        v-if="editingItem?.modal_price > 0"
                        class="space-y-1.5"
                    >
                        <p class="text-xs text-gray-400">
                            Harga cepat berdasarkan margin:
                        </p>
                        <div class="grid grid-cols-4 gap-1.5">
                            <button
                                v-for="pct in [10, 15, 20, 25, 30, 40, 50]"
                                :key="pct"
                                @click="
                                    customPriceInput =
                                        Math.ceil(
                                            (editingItem.modal_price *
                                                (1 + pct / 100)) /
                                                500,
                                        ) * 500
                                "
                                class="py-1.5 text-xs rounded-lg border border-gray-200 hover:bg-blue-50 hover:border-blue-300 font-medium text-gray-600 transition-colors"
                            >
                                +{{ pct }}%
                            </button>
                        </div>
                    </div>

                    <div class="flex gap-3 pt-2">
                        <button
                            v-if="editingItem?.is_custom_price"
                            @click="
                                resetPrice(editingItem);
                                showPriceModal = false;
                            "
                            class="px-4 py-2.5 border border-gray-200 text-gray-600 text-sm rounded-xl hover:bg-gray-50"
                        >
                            Reset
                        </button>
                        <button
                            @click="showPriceModal = false"
                            class="flex-1 py-2.5 border border-gray-200 text-gray-600 text-sm rounded-xl hover:bg-gray-50"
                        >
                            Batal
                        </button>
                        <button
                            @click="applyCustomPrice"
                            class="flex-1 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700"
                        >
                            Terapkan
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <ToastContainer />
    </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { Link, router, usePage } from "@inertiajs/vue3";
import Modal from "@/Components/shared/Modal.vue";
import ToastContainer from "@/Components/shared/ToastContainer.vue";

const props = defineProps({
    cart: {
        type: Object,
        default: () => ({ items: [], subtotal: 0, total: 0 }),
    },
    services: { type: Array, default: () => [] },
    categories: { type: Array, default: () => [] },
    products: { type: Array, default: () => [] },
});

// State
const scanInputRef = ref(null);
const barcodeInput = ref("");
const scanError = ref("");
const showCheckoutModal = ref(false);
const isProcessing = ref(false);
const productSearch = ref("");
const selectedCategory = ref(null);
const customerSearch = ref("");
const customerResults = ref([]);
const showCustomerDropdown = ref(false);
const selectedCustomer = ref(null);
const paymentMethod = ref("cash");
const amountPaid = ref(0);
const discountInput = ref(props.cart.discount_amount ?? 0);
const taxInput = ref(props.cart.tax_percentage ?? 0);
const cart = ref(props.cart);
const currentTime = ref("");
const showPriceModal = ref(false);
const editingItem = ref(null);
const customPriceInput = ref(0);

const marginPercent = computed(() => {
    if (!editingItem.value || !editingItem.value.modal_price) return null;
    const modal = editingItem.value.modal_price;
    const custom = customPriceInput.value;
    if (modal <= 0) return null;
    return (((custom - modal) / modal) * 100).toFixed(1);
});

const marginColor = computed(() => {
    const m = parseFloat(marginPercent.value);
    if (isNaN(m)) return "text-gray-400";
    if (m < 0) return "text-red-600";
    if (m < 10) return "text-orange-500";
    if (m < 20) return "text-yellow-600";
    return "text-green-600";
});

function openPriceEdit(item) {
    editingItem.value = item;
    customPriceInput.value = item.price;
    showPriceModal.value = true;
}

function applyCustomPrice() {
    if (!editingItem.value) return;
    router.post(
        route("pos.update-price"),
        {
            key: editingItem.value.key,
            price: customPriceInput.value,
        },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
                showPriceModal.value = false;
                editingItem.value = null;
            },
        },
    );
}

function resetPrice(item) {
    router.post(
        route("pos.update-price"),
        {
            key: item.key,
            price: item.original_price,
        },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
        },
    );
}
const paymentMethods = [
    { value: "cash", label: "Tunai", icon: "💵" },
    { value: "qris", label: "QRIS", icon: "📱" },
    { value: "debit", label: "Debit", icon: "💳" },
];

// Filter produk berdasarkan search dan kategori
const filteredProducts = computed(() => {
    return props.products.filter((p) => {
        const matchSearch =
            !productSearch.value ||
            p.name.toLowerCase().includes(productSearch.value.toLowerCase()) ||
            p.code.toLowerCase().includes(productSearch.value.toLowerCase());
        const matchCategory =
            selectedCategory.value === null ||
            p.category_id === selectedCategory.value;
        return matchSearch && matchCategory;
    });
});

const quickAmounts = computed(() => {
    const total = cart.value.total;
    const round = (v) => Math.ceil(v / 1000) * 1000;
    return [
        ...new Set([round(total), round(total + 10000), round(total + 50000)]),
    ].slice(0, 3);
});

// Format
const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v || 0);

const formatCurrencyShort = (v) => {
    if (v >= 1000000) return (v / 1000000).toFixed(1) + "jt";
    if (v >= 1000) return (v / 1000).toFixed(0) + "rb";
    return v;
};

// Scan
function processScan() {
    if (!barcodeInput.value.trim()) return;
    scanError.value = "";
    router.post(
        route("pos.add-by-scan"),
        { barcode: barcodeInput.value.trim() },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
                barcodeInput.value = "";
                scanInputRef.value?.focus();
            },
            onError: (errors) => {
                scanError.value =
                    errors.scan_error || "Produk tidak ditemukan.";
                barcodeInput.value = "";
            },
        },
    );
}

// Tambah produk langsung (tanpa modal)
function addProduct(product) {
    if (product.stock <= 0) return;
    router.post(
        route("pos.add-product"),
        { product_id: product.id, quantity: 1 },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
            onError: (e) => {
                alert(e.cart_error || "Stok tidak mencukupi");
            },
        },
    );
}

// Tambah jasa
function addService(serviceId) {
    router.post(
        route("pos.add-service"),
        { service_id: serviceId, quantity: 1 },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
        },
    );
}

// Update quantity
function updateQuantity(key, qty) {
    router.post(
        route("pos.update-item"),
        { key, quantity: qty },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
            onError: (errors) => {
                alert(errors.cart_error || "Gagal update");
            },
        },
    );
}

// Hapus item
function removeItem(key) {
    router.post(
        route("pos.remove-item"),
        { key },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
        },
    );
}

// Diskon & pajak
function applyDiscount() {
    router.post(
        route("pos.update-meta"),
        { discount_amount: discountInput.value },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
            onError: (errors) => {
                alert(errors.discount_amount || "Diskon tidak valid");
            },
        },
    );
}

function applyTax() {
    router.post(
        route("pos.update-meta"),
        { tax_percentage: taxInput.value },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
            onError: (errors) => {
                alert(errors.tax_percentage || "Pajak tidak valid");
            },
        },
    );
}

// Customer search
let customerTimer = null;
async function searchCustomers() {
    clearTimeout(customerTimer);
    if (!customerSearch.value) {
        customerResults.value = [];
        return;
    }
    customerTimer = setTimeout(async () => {
        const res = await fetch(
            route("customers.search") +
                "?q=" +
                encodeURIComponent(customerSearch.value),
        );
        customerResults.value = await res.json();
    }, 250);
}

function selectCustomer(c) {
    selectedCustomer.value = c;
    customerSearch.value = "";
    showCustomerDropdown.value = false;
    router.post(
        route("pos.update-meta"),
        { customer_id: c.id },
        { preserveScroll: true },
    );
}

function removeCustomer() {
    selectedCustomer.value = null;
    router.post(
        route("pos.update-meta"),
        { customer_id: null },
        { preserveScroll: true },
    );
}

// Checkout
function openCheckoutConfirm() {
    if (cart.value.items.length === 0) return;
    if (paymentMethod.value === "cash" && amountPaid.value === 0) {
        amountPaid.value = cart.value.total;
    }
    showCheckoutModal.value = true;
}

function processCheckout() {
    if (isProcessing.value) return;
    isProcessing.value = true;
    router.post(
        route("pos.checkout"),
        {
            payment_method: paymentMethod.value,
            amount_paid: amountPaid.value,
        },
        {
            onError: () => {
                isProcessing.value = false;
                showCheckoutModal.value = false;
            },
            onFinish: () => {
                isProcessing.value = false;
            },
        },
    );
}

function confirmClearCart() {
    if (confirm("Yakin ingin mengosongkan keranjang?")) {
        router.post(
            route("pos.clear-cart"),
            {},
            {
                onSuccess: (page) => {
                    cart.value = page.props.cart;
                },
            },
        );
    }
}

// Multi-cart functions
function addNewCart() {
    router.post(
        route("pos.new-cart"),
        {},
        {
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
        },
    );
}

function switchToCart(cartId) {
    if (cart.value.active_cart_id === cartId) return;
    router.post(
        route("pos.switch-cart"),
        { cart_id: cartId },
        {
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
        },
    );
}

function deleteCart(cartId) {
    if (!confirm("Hapus order ini?")) return;
    router.post(
        route("pos.delete-cart"),
        { cart_id: cartId },
        {
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
        },
    );
}

// Keyboard shortcuts
function handleKeydown(e) {
    if (e.key === "F1") {
        e.preventDefault();
        scanInputRef.value?.focus();
    }
    if (e.key === "Escape") {
        showCheckoutModal.value = false;
    }
}

// Clock
let clockInterval;
function updateClock() {
    currentTime.value = new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
    });
}

onMounted(() => {
    updateClock();
    clockInterval = setInterval(updateClock, 1000);
    document.addEventListener("keydown", handleKeydown);
    scanInputRef.value?.focus();
});

onUnmounted(() => {
    clearInterval(clockInterval);
    document.removeEventListener("keydown", handleKeydown);
});
</script>
