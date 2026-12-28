import { currentExperience } from "@/server/application/experience";
import { NotificationStore } from "@/server/application/notifications/notification-store";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";

export async function GET() {
  const context = await currentExperience();
  if (!context) return new Response(null, { status: 401 });
  const store = new NotificationStore(await getDatabase());
  const { items, unread } = await store.list(
    context.userId,
    new Date(),
    context.authorizedStaff,
  );
  return Response.json(
    {
      choices: context.choices,
      staff: context.authorizedStaff,
      destination: context.destination,
      unread,
      items: items.map((item) => ({
        id: item._id.toHexString(),
        title: item.title,
        body: item.body,
        deadline: item.deadline,
        read: !!item.readAt,
        destination: item.destination,
      })),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
