import { notFound } from "next/navigation";

/** Gives unknown addresses the normal site header and footer. */
export default function Missing() {
  notFound();
}
