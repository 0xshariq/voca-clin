import Image from "next/image";
import Link from "next/link";
export function WebsiteFooter() {
  return (
    <footer className="public-footer">
      <div className="site-container public-footer-main">
        <div className="footer-brand-block">
          <Link
            className="app-brand app-brand-light"
            href="/"
            aria-label="VocaClin home"
          >
            <Image
              alt=""
              className="app-brand-logo"
              height={128}
              src="/vocaclin-logo-inverse.svg"
              width={544}
            />
          </Link>
          <p>Healthcare language learning and assessment.</p>
        </div>
        <div className="footer-link-group">
          <h3>Product</h3>
          <Link href="/#how-it-works">How it works</Link>
          <Link href="/#explore-learning">Explore learning</Link>
          <Link href="/#capabilities">Capabilities</Link>
          <Link href="/products">Products and services</Link>
        </div>
        <div className="footer-link-group">
          <h3>Institutions</h3>
          <Link href="/institutions/enquiry">Make an enquiry</Link>
          <Link href="/sign-in?redirect_url=%2Finstitution">
            Institution sign in
          </Link>
          <Link href="/partners">Clients and partners</Link>
          <Link href="/testimonials">Testimonials</Link>
        </div>
        <div className="footer-link-group">
          <h3>Company</h3>
          <Link href="/about">About us</Link>
          <Link href="/blog">Blog and insights</Link>
          <Link href="/careers">Careers</Link>
          <Link href="/contact">Contact us</Link>
        </div>
        <div className="footer-link-group">
          <h3>Resources</h3>
          <Link href="/faq">FAQs</Link>
          <Link href="/discovery/search">Search learning resources</Link>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Service</Link>
        </div>
      </div>
      <div className="site-container public-footer-bottom">
        <span>© VocaClin</span>
      </div>
    </footer>
  );
}
