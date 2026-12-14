import Link from "next/link";
import BrandMark from "./BrandMark";

export default function Brand({ href = "/" }) {
  return (
    <Link href={href} className="brand" data-testid="link-brand">
      <BrandMark />
      <div className="brand-copy">
        <div className="brand-name">Romepharm</div>
        <div className="brand-sub">Parapharmacie</div>
      </div>
    </Link>
  );
}
