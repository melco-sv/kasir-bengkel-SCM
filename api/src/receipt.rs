//! Struk dalam ESC/POS, bahasa yang dipahami hampir semua printer thermal.

use chrono::{Datelike, NaiveDateTime, Timelike};
use rust_decimal::Decimal;

use crate::sales::SaleDetail;

/// Kertas yang sedang disusun. Lebarnya dalam huruf: 32 untuk 58 mm dan 48 untuk 80 mm.
struct Paper {
    width: usize,
    bytes: Vec<u8>,
}

impl Paper {
    fn new(width: usize) -> Self {
        // Setel ulang printer, supaya sisa pengaturan cetakan sebelumnya tidak ikut.
        let bytes = b"\x1b@".to_vec();
        Self { width, bytes }
    }

    fn command(&mut self, bytes: &[u8]) {
        self.bytes.extend_from_slice(bytes);
    }

    fn bold(&mut self, on: bool) {
        self.command(&[0x1b, b'E', u8::from(on)]);
    }

    fn tall(&mut self, on: bool) {
        self.command(&[0x1d, b'!', u8::from(on)]);
    }

    fn centered(&mut self, on: bool) {
        self.command(&[0x1b, b'a', u8::from(on)]);
    }

    fn text(&mut self, text: &str) {
        for line in wrap(&plain(text), self.width) {
            self.command(line.as_bytes());
            self.command(b"\n");
        }
    }

    /// Keterangan di kiri dan nilai di kanan; nilai pindah ke baris berikutnya bila tidak muat.
    fn row(&mut self, label: &str, value: &str) {
        let (label, value) = (plain(label), plain(value));
        if label.len() + 1 + value.len() <= self.width {
            let gap = self.width - label.len();
            self.text_line(&format!("{label}{value:>gap$}"));
        } else {
            self.text(&label);
            for line in wrap(&value, self.width) {
                let width = self.width;
                self.text_line(&format!("{line:>width$}"));
            }
        }
    }

    fn text_line(&mut self, line: &str) {
        self.command(line.as_bytes());
        self.command(b"\n");
    }

    fn rule(&mut self) {
        let line = "-".repeat(self.width);
        self.text_line(&line);
    }

    fn header(&mut self) {
        self.centered(true);
        self.bold(true);
        self.tall(true);
        self.text("SINAR CAHAYA MOTOR");
        self.tall(false);
        self.bold(false);
        self.text("Bengkel & Spare Part Kendaraan");
    }

    fn total(&mut self, label: &str, amount: Decimal) {
        self.bold(true);
        self.tall(true);
        self.row(label, &rupiah(amount));
        self.tall(false);
        self.bold(false);
    }

    /// Maju melewati pisau atau tepi sobek, lalu potong bila printernya punya pemotong.
    fn finish(mut self, cut: bool) -> Vec<u8> {
        self.centered(false);
        self.command(&[0x1b, b'd', 4]);
        if cut {
            self.command(&[0x1d, b'V', 66, 0]);
        }
        self.bytes
    }
}

pub fn sale(sale: &SaleDetail, width: usize, cut: bool) -> Vec<u8> {
    let SaleDetail {
        sale,
        items,
        returns,
        ..
    } = sale;
    let mut paper = Paper::new(width);
    paper.header();
    if sale.status == "cancelled" {
        paper.bold(true);
        paper.text("*** DIBATALKAN ***");
        paper.bold(false);
    }
    paper.centered(false);
    paper.rule();
    paper.row("Invoice", &sale.invoice_number);
    paper.row("Waktu", &date_time(sale.date));
    paper.row("Pelanggan", sale.customer.as_deref().unwrap_or("Umum"));
    if let Some(vehicle) = &sale.vehicle {
        paper.row("Kendaraan", vehicle);
    }
    paper.rule();
    for item in items {
        paper.text(&item.item_name);
        paper.row(
            &format!("{} x {}", item.quantity, rupiah(item.unit_price)),
            &rupiah(item.subtotal),
        );
    }
    paper.rule();
    paper.row("Subtotal", &rupiah(sale.subtotal));
    if !sale.discount_amount.is_zero() {
        paper.row("Diskon", &format!("-{}", rupiah(sale.discount_amount)));
    }
    if !sale.tax_amount.is_zero() {
        let percentage = sale
            .tax_percentage
            .normalize()
            .to_string()
            .replace('.', ",");
        paper.row(&format!("Pajak {percentage}%"), &rupiah(sale.tax_amount));
    }
    paper.total("TOTAL", sale.total);
    paper.row(
        &format!("Dibayar ({})", payment(&sale.payment_method)),
        &rupiah(sale.amount_paid),
    );
    if !sale.change_amount.is_zero() {
        paper.row("Kembalian", &rupiah(sale.change_amount));
    }
    for item in returns {
        paper.rule();
        paper.bold(true);
        paper.text(&format!("Retur {}", date_time(item.date)));
        paper.bold(false);
        for line in &item.items {
            let damaged = if line.restocked == Some(false) {
                " (rusak)"
            } else {
                ""
            };
            paper.text(&format!("{} x {}{damaged}", line.quantity, line.item_name));
        }
        paper.text(&format!("Alasan: {}", item.reason));
        paper.row(
            &format!("Uang kembali ({})", payment(&item.refund_method)),
            &rupiah(item.total),
        );
    }
    if !returns.is_empty() {
        paper.rule();
        let refunded: Decimal = returns.iter().map(|item| item.total).sum();
        paper.total("Setelah retur", sale.total - refunded);
    }
    paper.rule();
    paper.centered(true);
    paper.text("Terima kasih");
    paper.text("atas kunjungan Anda!");
    paper.text(&format!("Dilayani oleh: {}", sale.cashier));
    paper.finish(cut)
}

/// Halaman tes: baris angkanya tepat selebar kertas, jadi ukuran yang salah langsung terlihat.
pub fn test_page(width: usize, cut: bool, now: NaiveDateTime) -> Vec<u8> {
    let mut paper = Paper::new(width);
    paper.header();
    paper.text("Tes cetak berhasil");
    paper.text(&date_time(now));
    paper.centered(false);
    let ruler: String = (1..=width)
        .map(|n| char::from(b'0' + (n % 10) as u8))
        .collect();
    paper.text_line(&ruler);
    paper.text("Angka di atas harus tepat satu baris penuh. Kalau terpotong ke baris kedua, pilih 58 mm. Kalau di kanannya masih lapang, pilih 80 mm.");
    paper.total("TOTAL", Decimal::from(123_456));
    paper.finish(cut)
}

/// Hanya huruf yang ada di semua printer; tanda baca khusus diganti padanannya. Karakter kendali
/// dibuang supaya nama barang tidak bisa menjadi perintah printer.
fn plain(text: &str) -> String {
    text.chars()
        .filter_map(|c| match c {
            ' '..='~' => Some(c),
            '\t' | '\n' | '\r' | '\u{a0}' => Some(' '),
            '\u{2018}' | '\u{2019}' => Some('\''),
            '\u{201c}' | '\u{201d}' => Some('"'),
            '\u{2010}'..='\u{2015}' => Some('-'),
            '×' => Some('x'),
            'à'..='å' => Some('a'),
            'è'..='ë' => Some('e'),
            'ì'..='ï' => Some('i'),
            'ò'..='ö' => Some('o'),
            'ù'..='ü' => Some('u'),
            'ç' => Some('c'),
            'ñ' => Some('n'),
            c if c.is_control() => None,
            _ => Some('?'),
        })
        .collect()
}

/// Memecah di spasi; kata yang lebih panjang dari kertas dipotong paksa. Isinya harus sudah `plain`.
fn wrap(text: &str, width: usize) -> Vec<String> {
    let mut lines = vec![String::new()];
    for mut word in text.split_whitespace() {
        let last = lines.last_mut().expect("selalu ada satu baris");
        if !last.is_empty() && last.len() + 1 + word.len() <= width {
            last.push(' ');
            last.push_str(word);
            continue;
        }
        if !last.is_empty() {
            lines.push(String::new());
        }
        while word.len() > width {
            let (head, tail) = word.split_at(width);
            *lines.last_mut().expect("selalu ada satu baris") = head.to_owned();
            lines.push(String::new());
            word = tail;
        }
        lines
            .last_mut()
            .expect("selalu ada satu baris")
            .push_str(word);
    }
    lines
}

fn rupiah(amount: Decimal) -> String {
    let digits = amount.abs().trunc().to_string();
    let mut grouped = String::new();
    for (index, digit) in digits.chars().enumerate() {
        if index > 0 && (digits.len() - index) % 3 == 0 {
            grouped.push('.');
        }
        grouped.push(digit);
    }
    let cents = (amount.abs().fract() * Decimal::ONE_HUNDRED)
        .round()
        .normalize();
    let sign = if amount.is_sign_negative() && !amount.is_zero() {
        "-"
    } else {
        ""
    };
    if cents.is_zero() {
        format!("{sign}Rp {grouped}")
    } else {
        format!("{sign}Rp {grouped},{:0>2}", cents.to_string())
    }
}

fn date_time(time: NaiveDateTime) -> String {
    const MONTHS: [&str; 12] = [
        "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
    ];
    format!(
        "{} {} {}, {:02}.{:02}",
        time.day(),
        MONTHS[time.month0() as usize],
        time.year(),
        time.hour(),
        time.minute()
    )
}

fn payment(method: &str) -> &str {
    match method {
        "cash" => "Tunai",
        "qris" => "QRIS",
        "debit" => "Debit",
        other => other,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn long_text_never_exceeds_the_paper() {
        let mut paper = Paper::new(32);
        paper.text("Kampas rem depan belakang Honda Vario 125 original AHM 06455KVB");
        paper.text(&"X".repeat(70));
        paper.row("Pelanggan", "PT Nama Pelanggan Yang Panjang Sekali Sekali");
        paper.row("12345678901234567890", "12345678901");
        paper.row("12345678901234567890", "123456789012");
        let text = String::from_utf8(paper.bytes[2..].to_vec()).unwrap();
        assert!(text.lines().all(|line| line.len() <= 32), "{text}");
        assert!(text.contains("12345678901234567890 12345678901\n"));
        assert!(text.contains("12345678901234567890\n                    123456789012\n"));
    }

    #[test]
    fn names_cannot_contain_printer_commands() {
        assert_eq!(
            plain("Oli\u{1b}@ “Café” – 1×\u{7f}中"),
            "Oli@ \"Cafe\" - 1x?"
        );
    }

    #[test]
    fn money_matches_the_screen() {
        for (value, text) in [
            ("0", "Rp 0"),
            ("999.00", "Rp 999"),
            ("1234567.00", "Rp 1.234.567"),
            ("1000.05", "Rp 1.000,05"),
            ("1000.50", "Rp 1.000,50"),
            ("-2500", "-Rp 2.500"),
        ] {
            assert_eq!(rupiah(value.parse().unwrap()), text);
        }
    }
}
