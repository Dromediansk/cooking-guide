import { requireHousehold } from "@/server/household";
import { ScheduleEditor } from "./schedule-editor";

export const metadata = { title: "Kto kedy je" };

export default async function SchedulePage() {
  const household = await requireHousehold();
  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-4xl font-extrabold tracking-tight">Kto kedy je</h1>
      <ScheduleEditor members={household.members.map((m) => ({ id: m.id, name: m.name }))} schedule={household.schedule} />
    </div>
  );
}
