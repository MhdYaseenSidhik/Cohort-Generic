import type { ReactNode } from "react";

interface Props {
  label: string;
  value: ReactNode;
  unit?: string;
  sub?: ReactNode;
  foot?: ReactNode;
  hero?: boolean;
  pressed?: boolean;
  onClick?: () => void;
  icon?: ReactNode;
}

export function Kpi({ label, value, unit, sub, foot, hero, pressed, onClick, icon }: Props) {
  const body = (
    <>
      <span className="kpi__label">
        {icon}
        {label}
      </span>
      <span className={`kpi__value ${hero ? "kpi__value--hero" : ""}`}>
        {value}
        {unit ? <span className="kpi__unit">{unit}</span> : null}
      </span>
      {sub ? <span className="kpi__sub">{sub}</span> : null}
      {foot}
    </>
  );
  if (onClick)
    return (
      <button type="button" className="kpi" onClick={onClick} aria-pressed={pressed}>
        {body}
      </button>
    );
  return <div className="kpi">{body}</div>;
}
