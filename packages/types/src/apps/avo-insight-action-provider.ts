import type { InsightCandidate, InsightDetectorContext } from "../avo-insights";
import type { ConnectedAppData } from "./connected-app.data";
export interface IAvoInsightActionProvider {
  getInsightActionKinds(): string[];
  executeInsightAction(
    app: ConnectedAppData,
    kind: string,
    insight: InsightCandidate,
    context: InsightDetectorContext,
  ): Promise<void>;
}
