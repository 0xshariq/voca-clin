import "server-only";
import { assessments } from "@/server/application/composition/examinations";
import { provisionPracticeEligibility } from "@/server/application/composition/pilot";
import { evaluateObjectiveResponses } from "@/server/modules/evaluation";
import { ExamError, requireExam } from "@/server/modules/examinations";
import { projectQuestion } from "@/server/modules/question-bank";
import { id } from "@/shared/contracts/question-bank/question";
export async function assessmentQueries(user: string) {
  const { repo, owner, banks, service, policy, reconcile, transaction } =
    await assessments(user);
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
          const candidate = await repo.version(e.id, e.active);
          if (candidate)
            await provisionPracticeEligibility(candidate, user, new Date());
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
      // Institution assignments expose only the examinations assigned to this
      // learner; revoked or unassigned examinations resolve to unavailable.
      const known = new Set(links.map((link) => link.id));
      const organizations = await (
        await import("@/server/application/composition/organizations")
      ).getOrganizationsRuntime();
      const memberships = await organizations.memberships.listForUser({
        userId: user,
      });
      for (const membership of memberships) {
        const assignments = await organizations.assignments.listForTenant({
          organizationId: membership.organizationId,
        });
        for (const assignment of assignments) {
          if (
            assignment.status !== "published" ||
            assignment.resource.module !== "examinations" ||
            known.has(assignment.resource.resourceId)
          ) {
            continue;
          }
          try {
            const exam = await repo.get(assignment.resource.resourceId);
            requireExam(exam);
            if (exam.active !== assignment.resource.versionId) continue;
            const v = await service.authorized(
              exam,
              assignment.resource.versionId,
            );
            known.add(exam.id);
            links.push({
              id: exam.id,
              title: v.definition.title,
              status: "Institution assignment",
            });
          } catch (error) {
            if (!(error instanceof ExamError)) throw error;
          }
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
      const pendingAttempts = await repo.pending(user, id);
      const pending = pendingAttempts[0] ?? null;
      let context =
        pending?.context ??
        (exam.owner.kind === "institution"
          ? `institution:${exam.owner.id}`
          : `${exam.owner.kind}:${exam.owner.id}`);
      const version = pending?.version ?? exam.active;
      requireExam(personal || (version && (!exam.retired || pending)));
      const v = version ? await service.authorized(exam, version) : null;
      const d = v?.definition ?? exam.draft;
      let limit = d.settings.attemptLimit;
      let assignmentId = pending?.assignmentId;
      if (!pending && v && exam.owner.kind !== "personal") {
        const institutional = await policy.institutional?.({
          exam,
          version: v,
          user,
          at: Date.now(),
        });
        if (
          institutional &&
          !(
            exam.owner.kind === "platform" &&
            (await policy.eligible(v, user, Date.now()))
          )
        ) {
          context = `institution:${institutional.organizationId}`;
          assignmentId = institutional.assignmentId;
        }
        if (institutional?.attemptLimit != null) {
          limit =
            limit === null
              ? institutional.attemptLimit
              : Math.min(limit, institutional.attemptLimit);
        }
      }
      const exhausted =
        limit !== null &&
        (await repo.count(
          user,
          id,
          context,
          version ?? undefined,
          assignmentId,
        )) >= limit;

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
    async result(attemptId: string) {
      requireExam(id.safeParse(attemptId).success);
      const history = await repo.history(user);
      const item = history.find((candidate) => candidate.id === attemptId);
      requireExam(item && item.status !== "frozen");
      await reconcile(item.examId);

      return transaction(async ({ repo, evaluations, service }) => {
        const delivery = await service.view(item.examId, attemptId);
        const attempt = await repo.attempt(user, item.examId, attemptId);
        requireExam(attempt && attempt.learner === user);
        let result = await evaluations.getForLearner(user, attemptId);
        if (
          !result &&
          (attempt.status === "submitted" || attempt.status === "expired")
        ) {
          const examination = await repo.version(
            attempt.examId,
            attempt.version,
          );
          requireExam(examination);
          const candidate = evaluateObjectiveResponses({
            attempt,
            examination,
          });
          if (candidate) result = await evaluations.createIfAbsent(candidate);
        }

        const resultHistory = result
          ? await evaluations.historyForLearner(user, attemptId)
          : [];
        return {
          attempt: {
            id: attempt.id,
            examId: attempt.examId,
            title: delivery.title,
            version: attempt.version,
            status: attempt.status,
            started: attempt.started,
            submitted: attempt.submitted,
            itemCount: attempt.items.length,
          },
          result: result
            ? {
                status: result.status,
                method: result.method,
                rubricVersion: result.rubricVersion,
                revision: result.revision,
                correctItems:
                  result.status === "released" ? result.correctItems : null,
                evaluatedItems:
                  result.status === "released" ? result.evaluatedItems : null,
                pendingItems: result.pendingItems,
                createdAt: result.createdAt,
                releasedAt: result.releasedAt,
                corrected: result.revision > 1,
              }
            : null,
          corrections:
            result?.status === "released"
              ? resultHistory.slice(0, -1).map((version) => ({
                  revision: version.revision,
                  correctItems: version.correctItems,
                  evaluatedItems: version.evaluatedItems,
                  releasedAt: version.releasedAt,
                }))
              : [],
        };
      });
    },
  };
}
