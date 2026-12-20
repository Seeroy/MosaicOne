import { notFound } from "next/navigation";
import { ToastPlayground } from "@/features/dev/ToastPlayground";

// not available in a production build
export default function ToastPlaygroundPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ToastPlayground />;
}
