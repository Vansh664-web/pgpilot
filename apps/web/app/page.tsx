import { redirect } from "next/navigation";
import { Landing } from "./landing";

export default function Home() {
  if (process.env.NEXT_PUBLIC_SITE_MODE === "demo") {
    redirect("/demo");
  }
  return <Landing />;
}
