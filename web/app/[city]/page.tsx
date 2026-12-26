import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { HomeView } from "@/components/HomeView";
import { findCity } from "@/lib/cities";

interface Props {
  params: Promise<{ city: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const city = findCity((await params).city);
  return { title: city ? `Movies in ${city.name} Today` : "Page not found" };
}

export default async function CityPage({ params }: Props) {
  await connection();
  const city = findCity((await params).city);
  if (!city) notFound();
  return <HomeView city={city.slug} />;
}
