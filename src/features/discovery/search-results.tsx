import Link from "next/link";
import { Button } from "@/components/vocaclin/button";
import { Input } from "@/components/vocaclin/input";
import { getCurrentLearner } from "@/server/application/auth/current-learner";
import { searchPublicDiscovery } from "@/server/application/composition/discovery";
import {
  limitPublicRequest,
  limitRequest,
} from "@/server/application/request-limits";

export async function SearchResults({
  path,
  searchParams,
}: {
  path: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const page = Number(params.page ?? 1);
  const invalid =
    query.length > 100 || !Number.isInteger(page) || page < 1 || page > 50;
  async function search() {
    const learner = await getCurrentLearner();
    if (learner) await limitRequest("search", learner.actor.userId);
    else await limitPublicRequest("publicSearch");
    return searchPublicDiscovery(
      query,
      page,
      path === "/learn/search" && !!learner,
    );
  }
  const result = query && !invalid ? await search().catch(() => null) : null;
  const link = (page: number) =>
    `${path}?${new URLSearchParams({ q: query, page: String(page) })}`;
  return (
    <section className="site-container grid gap-6 py-12">
      <h1 className="text-3xl font-bold">Explore learning</h1>
      <form className="flex flex-wrap gap-3">
        <Input
          className="min-w-0 flex-1"
          type="search"
          aria-label="Search courses, activities and examinations"
          placeholder="Search courses, activities and examinations"
          name="q"
          maxLength={100}
          required
          defaultValue={query.slice(0, 100)}
        />
        <Button type="submit">Search</Button>
      </form>
      {invalid ? (
        <p role="alert">Enter up to 100 characters and a valid page.</p>
      ) : query && !result ? (
        <p role="alert">Search is temporarily unavailable.</p>
      ) : null}
      {result && (
        <>
          <ul className="grid gap-4 sm:grid-cols-2">
            {result.items.map(({ title, kind, key }) => (
              <li key={key} className="rounded-xl border bg-card p-5">
                <p className="text-sm text-muted-foreground">
                  {
                    {
                      curriculum: "Curriculum",
                      learning: "Activity",
                      examinations: "Examination",
                    }[kind]
                  }
                </p>
                <h2 className="font-semibold">{title}</h2>
              </li>
            ))}
          </ul>
          {!result.items.length && <p>No matching resources on this page.</p>}
          <nav aria-label="Search pages" className="flex gap-4">
            {page > 1 && <Link href={link(page - 1)}>Previous</Link>}
            {result.next && <Link href={link(page + 1)}>Next</Link>}
          </nav>
        </>
      )}
    </section>
  );
}
