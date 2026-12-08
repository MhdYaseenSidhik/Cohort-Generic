import { SelectionProvider, useSelection } from "./state/SelectionContext";
import { Shell } from "./components/Shell";
import { HealthScreen } from "./screens/health/HealthScreen";
import { ReorderScreen } from "./screens/reorder/ReorderScreen";

function Screens() {
  const { selection } = useSelection();
  return <Shell>{selection.screen === "reorder" ? <ReorderScreen selection={selection} /> : <HealthScreen selection={selection} />}</Shell>;
}

export default function App() {
  return (
    <SelectionProvider>
      <Screens />
    </SelectionProvider>
  );
}
