import type { AdminCycle } from "@/lib/cycles";
import { toInput } from "@/lib/time";
import { Text } from "./Form";

export default function CycleFields({ cycle: c }: { cycle?: AdminCycle }) {
  return (
    <>
      <Text label="Cycle" name="title" defaultValue={c?.title} placeholder="Fall 2027" maxLength={80} required />
      <div className="field-row">
        <Text label="Opens" name="opens_at" type="datetime-local" defaultValue={toInput(c?.opens_at)} required />
        <Text label="Closes" name="closes_at" type="datetime-local" defaultValue={toInput(c?.closes_at)} required />
        <Text label="Reviews due" name="review_due_at" type="datetime-local" defaultValue={toInput(c?.review_due_at)} required />
      </div>
    </>
  );
}
