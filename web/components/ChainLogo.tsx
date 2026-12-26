import { CHAIN_LOGOS } from "@/lib/images";

/** The logo of a cinema chain. The cinema's name next to it says the same, so alt is empty. */
export function ChainLogo({ chain }: { chain: string }) {
  const logo = CHAIN_LOGOS[chain];
  if (!logo) return null;
  return (
    <div className="cinema-logo">
      <img src={logo.file} alt="" width={logo.width} height={logo.height} />
    </div>
  );
}
