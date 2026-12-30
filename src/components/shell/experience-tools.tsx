"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/vocaclin/button";
import { acknowledgeNotification } from "@/server/actions/acknowledge-notification";
import { switchExperience } from "@/server/actions/switch-experience";

type Inbox = {
  timeZone?: string;
  choices: { id: string; name: string }[];
  staff: boolean;
  destination: string;
  unread: number;
  items: {
    id: string;
    title: string;
    body: string;
    deadline: string | null;
    read: boolean;
    destination: string;
  }[];
};

export function ExperienceTools() {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    void refresh;
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController | undefined;
    let delay = 60000;
    const load = async () => {
      clearTimeout(timer);
      controller?.abort();
      if (document.hidden) return;
      const request = new AbortController();
      controller = request;
      try {
        const response = await fetch("/api/v1/notifications", {
          cache: "no-store",
          signal: request.signal,
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (request.signal.aborted) return;
        setInbox(data);
        setFailed(false);
        delay = 60000;
      } catch {
        if (request.signal.aborted) return;
        setInbox(null);
        setFailed(true);
        delay = Math.min(delay * 2, 300000);
      }
      timer = setTimeout(load, delay);
    };
    void load();
    window.addEventListener("focus", load);
    document.addEventListener("visibilitychange", load);
    return () => {
      clearTimeout(timer);
      controller?.abort();
      window.removeEventListener("focus", load);
      document.removeEventListener("visibilitychange", load);
    };
  }, [refresh]);

  async function acknowledge(id: string | null) {
    try {
      await acknowledgeNotification(id);
      setRefresh((value) => value + 1);
    } catch {
      setFailed(true);
    }
  }

  return (
    <details className="relative text-sm text-foreground">
      <summary className="cursor-pointer rounded-lg bg-card px-3 py-2">
        Experiences and notifications{" "}
        {inbox?.unread ? <strong>{inbox.unread} unread</strong> : null}
      </summary>
      <div className="absolute right-0 z-30 grid max-h-[70vh] w-72 max-w-[85vw] gap-3 overflow-auto rounded-lg border bg-card p-4 shadow-lg">
        <form action={switchExperience} className="grid gap-2">
          <Button name="experience" value="personal" type="submit">
            Personal home
          </Button>
          {inbox?.choices.map((org) => (
            <Button
              key={org.id}
              name="experience"
              value={org.id}
              type="submit"
              variant="outline"
            >
              {org.name}
            </Button>
          ))}
          {inbox?.staff && (
            <Button
              name="experience"
              value="staff"
              type="submit"
              variant="outline"
            >
              Platform Operations
            </Button>
          )}
        </form>
        {inbox && <Link href={inbox.destination}>Resume last experience</Link>}
        {failed ? (
          <p role="alert">Notifications unavailable.</p>
        ) : !inbox ? (
          <p>Loading notifications…</p>
        ) : !inbox.items.length ? (
          <p>No notifications.</p>
        ) : (
          <>
            {inbox.unread > 0 && (
              <Button onClick={() => acknowledge(null)}>
                Mark all as read
              </Button>
            )}
            {inbox.items.map((item) => (
              <article key={item.id} className="border-t pt-2">
                <Link href={item.destination} className="font-semibold">
                  {item.title}
                </Link>
                <p>{item.body}</p>
                {item.deadline && (
                  <time dateTime={item.deadline}>
                    {new Intl.DateTimeFormat("en", {
                      timeZone: inbox.timeZone,
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(item.deadline))}
                  </time>
                )}
                {!item.read && (
                  <Button variant="ghost" onClick={() => acknowledge(item.id)}>
                    Mark as read
                  </Button>
                )}
              </article>
            ))}
          </>
        )}
      </div>
    </details>
  );
}
