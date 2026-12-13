import { Leaf } from "lucide-react";

export default function BrandMark({ size = 19 }) {
  return (
    <div className="brand-mark" aria-hidden="true">
      <Leaf size={size} strokeWidth={2.4} />
    </div>
  );
}
