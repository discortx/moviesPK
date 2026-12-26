import { connection } from "next/server";
import { HomeView } from "@/components/HomeView";

export default async function HomePage() {
  await connection(); // make this page when a visitor asks for it, not during the build
  return <HomeView />;
}
