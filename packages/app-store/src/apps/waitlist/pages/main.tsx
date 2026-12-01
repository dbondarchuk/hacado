import { WaitlistTable } from "../table/table";
import { WaitlistTableAction } from "../table/table-action";

export const WaitlistPage: React.FC<{ appId: string }> = ({ appId }) => {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <WaitlistTableAction appId={appId} />
      <WaitlistTable appId={appId} />
    </div>
  );
};
