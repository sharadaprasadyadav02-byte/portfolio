export default function Loader({ message, tone = "normal" }) {
  return (
    <main className={`loader-page ${tone}`}>
      <div className="loader-card">
        <span className="loader-pulse" />
        <p>{message}</p>
      </div>
    </main>
  );
}
