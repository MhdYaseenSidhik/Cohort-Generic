import { useState, type ReactNode } from "react";
import { Activity, BarChart3, ClipboardList, Filter, PackageSearch, TrendingUp, Target, Wallet } from "lucide-react";
import { useDataset } from "../data/useDataset";
import { fmtDate } from "../data/format";
import { useSelection } from "../state/SelectionContext";
import { scopeLabel, type ScreenId } from "../state/selection";
import { ThemeToggle } from "./ThemeToggle";
import { PlantSwitch } from "./PlantSwitch";
import { TypeFilter } from "./TypeFilter";
import { MaterialPicker } from "./MaterialPicker";

const TABS: { id: ScreenId; label: string; Icon: typeof Activity }[] = [
  { id: "health", label: "Inventory health", Icon: Activity },
  { id: "reorder", label: "Reorder", Icon: ClipboardList },
  { id: "consumption", label: "Consumption", Icon: BarChart3 },
  { id: "forecast", label: "Forecast", Icon: TrendingUp },
  { id: "accuracy", label: "Accuracy", Icon: Target },
  { id: "spend", label: "Spend", Icon: Wallet },
];
const TITLE: Record<ScreenId, string> = { health: "Inventory health", reorder: "Reorder", consumption: "Consumption", forecast: "Forecast", accuracy: "Forecast accuracy (backtest)", spend: "Spend against plan" };

export function Shell({ children }: { children: ReactNode }) {
  const { selection, update } = useSelection();
  const manifest = useDataset("manifest");
  const [open, setOpen] = useState(false);
  const asOf = manifest.status === "ready" ? fmtDate(manifest.data.dataThrough) : "…";

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = (i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length;
    update({ screen: TABS[n].id });
    (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
  };

  return (
    <div className="shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="header">
        <div className="header__inner">
          <div className="brand">
            <span className="brand__mark"><PackageSearch size={20} aria-hidden /></span>
            <div>
              <p className="brand__title">Plant 1 &amp; 2 Inventory Control</p>
              <p className="brand__sub">HZL_DEMO_01 · HZL_DEMO_02 · ZSPR &amp; ZSPN</p>
            </div>
          </div>
          <div className="header__right">
            <div className="asof"><span className="asof__label">Data as of </span><strong>{asOf}</strong></div>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <div className="filterbar" role="search" aria-label="Filters">
        <div className="filterbar__inner">
          <PlantSwitch />
          <button type="button" className="btn filters-toggle" aria-expanded={open} aria-controls="more-filters" onClick={() => setOpen((o) => !o)}>
            <Filter size={16} aria-hidden /> Filters
          </button>
          <div className="filter-extra" id="more-filters" data-open={open}>
            <TypeFilter />
            <MaterialPicker />
          </div>
        </div>
      </div>
      <nav className="tabs" aria-label="Screens">
        <div className="tabs__inner" role="tablist">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={selection.screen === t.id}
              aria-controls="main"
              tabIndex={selection.screen === t.id ? 0 : -1}
              className="tab"
              onClick={() => update({ screen: t.id })}
              onKeyDown={(e) => onTabKey(e, i)}
            >
              <t.Icon size={16} aria-hidden /> {t.label}
            </button>
          ))}
        </div>
      </nav>
      <main className="main" id="main" role="tabpanel" aria-labelledby={`tab-${selection.screen}`}>
        <div className="page-head">
          <h1>{TITLE[selection.screen]}</h1>
          <span className="scope">{scopeLabel(selection)}</span>
        </div>
        {children}
      </main>
      <footer className="footer">
        <div className="footer__inner">
          <span>Data as of {asOf}. Quantities are in each material's own unit of measure; money is INR.</span>
          <span>{manifest.status === "ready" ? manifest.data.disclaimer : manifest.status === "error" ? "Disclaimer unavailable: manifest.json failed to load." : "Loading source disclaimer…"}</span>
        </div>
      </footer>
    </div>
  );
}
