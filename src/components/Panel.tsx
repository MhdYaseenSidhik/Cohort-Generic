import type { ReactNode } from "react";

export function Panel({ title, caption, actions, children, flush }: { title: string; caption?: ReactNode; actions?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className={`panel ${flush ? "panel--flush" : ""}`} aria-label={title}>
      <div className="panel__head">
        <div>
          <h3 className="panel__title">{title}</h3>
          {caption ? <p className="panel__caption">{caption}</p> : null}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
