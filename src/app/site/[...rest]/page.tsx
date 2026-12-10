import { notFound } from "next/navigation";

/** Any other address on the website shows the website's own 404 page. */
export default function SiteCatchAll() {
  notFound();
}
