import { notFound } from "next/navigation";

// Any unknown path under a language lands here, so it gets the branded 404 in [lang]/not-found.
export default function Missing() {
  notFound();
}
