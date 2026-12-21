import "server-only";
import { assessments } from "@/server/application/composition/examinations";
import { ExamError, requireExam } from "@/server/modules/examinations";
import { projectQuestion } from "@/server/modules/question-bank";
export async function assessmentQueries(user: string) {
  const { repo, owner, banks, service, reconcile } = await assessments(user);
  return {
    reconcile,
    view: service.view,
    listBanks: banks.list,
    owned: () => repo.list(owner),
    async questions(bankId?: string) {
      return (await banks.questions(bankId)).map((q) => ({
        ...projectQuestion(q),
        retired: q.retired,
        revision: q.revision,
      }));
    },
    async catalog() {
      const personal = await repo.list(owner),
        history = await repo.history(user);
      const links = personal.map((e) => ({
        id: e.id,
        title: e.draft.title,
        status: e.retired
          ? "Retired"
          : e.active
            ? "Private · active"
            : "Private draft",
      }));
      const restricted = new Set<string>();
      for (const item of history) {
        if (
          item.status === "frozen" ||
          personal.some((e) => e.id === item.examId)
        )
          continue;
        try {
          const e = await repo.get(item.examId);
          requireExam(e);
          await service.authorized(e, item.version);
        } catch (error) {
          if (!(error instanceof ExamError)) throw error;
          restricted.add(item.id);
        }
      }
      for (const e of await repo.platforms()) {
        if (!e.active) continue;
        try {
          const v = await service.authorized(e, e.active);
          links.push({
            id: e.id,
            title: v.definition.title,
            status: "Platform",
          });
        } catch (error) {
          if (!(error instanceof ExamError)) throw error;
        }
      }

      return {
        links,
        history: history.map((a) => ({
          id: a.id,
          examId: a.examId,
          title: restricted.has(a.id) ? "" : a.title,
          status: a.status,
          started: a.started,
          restricted: restricted.has(a.id),
        })),
      };
    },
    async details(id: string) {
      const exam = await repo.get(id);
      requireExam(exam);
      const personal = exam.owner.kind === "personal" && exam.owner.id === user;
      const context = `${exam.owner.kind}:${exam.owner.id}`;
      const pending = await repo.active(user, id, context);
      const version = pending?.version ?? exam.active;
      requireExam(personal || (version && (!exam.retired || pending)));
      const v = version ? await service.authorized(exam, version) : null;
      const d = v?.definition ?? exam.draft;
      const limit = d.settings.attemptLimit;
      const exhausted =
        limit !== null && (await repo.count(user, id, context)) >= limit;

      return {
        personal,
        retired: exam.retired,
        pending: !!pending,
        activated: !!v,
        d,
        limit,
        exhausted,
      };
    },
  };
}
