export function SectionHead({ title, sub }: { title: string; sub: string }) {
  return (
    <div>
      <h2 className="section-title">{title}</h2>
      <p className="section-sub">{sub}</p>
    </div>
  );
}
