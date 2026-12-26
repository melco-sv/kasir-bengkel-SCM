/** Angka yang berputar seperti odometer setiap kali nilainya berubah. */
export function Rolling({ value, className = "" }: { value: string; className?: string }) {
  const characters = [...value];
  return (
    <span className={className}>
      <span className="sr-only">{value}</span>
      <span className="odometer" aria-hidden="true">
        {characters.map((character, index) => {
          // Dihitung dari kanan, supaya satuan tetap satuan saat jumlah angkanya bertambah.
          const key = characters.length - index;
          return /\d/.test(character) ? (
            <span key={key} className="odometer-digit" style={{ "--digit": character } as React.CSSProperties} />
          ) : (
            <span key={key}>{character}</span>
          );
        })}
      </span>
    </span>
  );
}
