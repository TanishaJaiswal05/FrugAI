import Notice from "@/components/Notice";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main-content" className="px-4 sm:px-6">
        <Notice
          title="We can’t find that page"
          body="The link may be mistyped, or the report may have been removed."
          action="Start a new estimate"
        />
      </main>
      <SiteFooter />
    </>
  );
}
