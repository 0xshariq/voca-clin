import Image from "next/image";
import Link from "next/link";

export function AppBrand({
  tone = "default",
}: {
  tone?: "default" | "inverse";
} = {}) {
  return (
    <Link className="app-brand" href="/" aria-label="VocaClin home">
      <Image
        alt=""
        className="app-brand-logo"
        height={128}
        loading="eager"
        src={
          tone === "inverse"
            ? "/vocaclin-logo-inverse.svg"
            : "/vocaclin-logo.svg"
        }
        width={544}
      />
    </Link>
  );
}
