/** Seberkas cahaya dari barang yang dipilih ke total keranjang. Hanya hiasan; keranjang sudah berubah sebelum ini tampil. */
export function flyToTotal(from: Element) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Keranjang dan tombol keranjang di HP sama-sama punya total; pakai yang sedang terlihat.
  const target = [...document.querySelectorAll("[data-cart-total]")].find((element) => element.getClientRects().length > 0);
  if (!target) return;
  const start = from.getBoundingClientRect();
  const end = target.getBoundingClientRect();
  const [x1, y1] = [start.left + start.width / 2, start.top + start.height / 2];
  const [x2, y2] = [end.right - 40, end.top + end.height / 2];
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const streak = document.createElement("span");
  streak.setAttribute("aria-hidden", "true");
  streak.className = "light-streak";
  document.body.append(streak);
  const at = (x: number, y: number, length: number) => `translate(${x}px, ${y}px) rotate(${angle}rad) scaleX(${length})`;
  streak
    .animate(
      [
        { transform: at(x1, y1, 0.2), opacity: 0 },
        { transform: at(x1 + (x2 - x1) * 0.25, y1 + (y2 - y1) * 0.25, 1), opacity: 1, offset: 0.3 },
        { transform: at(x2, y2, 0.15), opacity: 0.9 },
      ],
      { duration: 420, easing: "cubic-bezier(0.5, 0, 0.2, 1)" },
    )
    .finished.catch(() => undefined)
    .finally(() => streak.remove());
}
