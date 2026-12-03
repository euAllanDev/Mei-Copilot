export default function Carregando() {
  return (
    <main className="tela" aria-busy="true" aria-label="Carregando">
      <div className="esqueleto" style={{ height: 44, width: "55%" }} />
      <div className="esqueleto" style={{ height: 150 }} />
      <div className="esqueleto" style={{ height: 260 }} />
    </main>
  );
}
