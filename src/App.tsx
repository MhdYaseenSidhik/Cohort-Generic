import { SelectionProvider, useSelection } from "./state/SelectionContext";
import { Shell } from "./components/Shell";
import { HealthScreen } from "./screens/health/HealthScreen";
import { ReorderScreen } from "./screens/reorder/ReorderScreen";
import { ConsumptionScreen } from "./screens/consumption/ConsumptionScreen";
import { ForecastScreen } from "./screens/forecast/ForecastScreen";
import { AccuracyScreen } from "./screens/accuracy/AccuracyScreen";
import { SpendScreen } from "./screens/spend/SpendScreen";
import type { Selection } from "./state/selection";

function Screen({ selection }: { selection: Selection }) {
  switch (selection.screen) {
    case "reorder": return <ReorderScreen selection={selection} />;
    case "consumption": return <ConsumptionScreen selection={selection} />;
    case "forecast": return <ForecastScreen selection={selection} />;
    case "accuracy": return <AccuracyScreen selection={selection} />;
    case "spend": return <SpendScreen selection={selection} />;
    default: return <HealthScreen selection={selection} />;
  }
}

function Screens() {
  const { selection } = useSelection();
  return <Shell><Screen selection={selection} /></Shell>;
}

export default function App() {
  return (
    <SelectionProvider>
      <Screens />
    </SelectionProvider>
  );
}
