import Image from "next/image";
import Link from "next/link";

export function AppBrand() {
  return (
    <Link className="app-brand" href="/" aria-label="VocaClin home">
      <span className="brand-mark" aria-hidden="true">
        <Image
          alt=""
          className="brand-mark-image"
          height={36}
          src="/vocaclin-logo.svg"
          width={36}
        />
      </span>
      <span className="brand-name">VocaClin</span>
    </Link>
  );
}
