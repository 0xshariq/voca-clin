"use client";

import { type FormEvent, useState, useTransition } from "react";
import { Badge } from "@/components/vocaclin/badge";
import { Button } from "@/components/vocaclin/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/vocaclin/card";
import { completeLearningActivityAction } from "@/server/actions/learning/complete-activity";
import { saveLearningActivityResponseAction } from "@/server/actions/learning/save-activity-response";
import { startLearningActivityAction } from "@/server/actions/learning/start-activity";
import type { ActivityContent } from "@/server/modules/learning/domain/activity/activity-content";
import type { ActivityFeedback } from "@/server/modules/learning/domain/activity/activity-evaluation";
import type { ActivityAttemptView } from "@/shared/contracts/learning/activity-attempt-view";

type StartContext =
  | Readonly<{
      mode: "practice";
      publishedVersionId: string;
      idempotencyKey: string;
    }>
  | Readonly<{
      mode: "lesson";
      publishedVersionId: string;
      curriculumId: string;
      curriculumVersion: number;
      lessonId: string;
      enrolmentId: string;
      organizationAssignmentId?: string | null;
      idempotencyKey: string;
    }>;

type ActivityPlayerProps = Readonly<{
  activity: ActivityContent;
  attempt: ActivityAttemptView | null;
  feedback: ActivityFeedback | null;
  returnTo: string;
  startContext: StartContext;
}>;

export function ActivityPlayer({
  activity,
  attempt,
  feedback,
  returnTo,
  startContext,
}: ActivityPlayerProps) {
  if (!attempt || attempt.status === "completed") {
    return (
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">
              {activity.type.replaceAll("_", " ")}
            </Badge>
            <Badge variant="secondary">{activity.skills.join(", ")}</Badge>
          </div>
          <CardTitle>{activity.title}</CardTitle>
          {activity.description ? (
            <CardDescription>{activity.description}</CardDescription>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-4">
          <ActivityPrompt activity={activity} />
          {attempt ? (
            <div className="rounded-lg bg-soft-teal/50 p-4">
              <p className="font-medium">Activity completed</p>
              <Feedback activity={activity} feedback={feedback} />
            </div>
          ) : null}
          <form action={startLearningActivityAction}>
            <input name="mode" type="hidden" value={startContext.mode} />
            <input name="activityId" type="hidden" value={activity.id} />
            <input
              name="publishedVersionId"
              type="hidden"
              value={startContext.publishedVersionId}
            />
            <input
              name="idempotencyKey"
              type="hidden"
              value={startContext.idempotencyKey}
            />
            {startContext.mode === "lesson" ? (
              <>
                <input
                  name="curriculumId"
                  type="hidden"
                  value={startContext.curriculumId}
                />
                <input
                  name="curriculumVersion"
                  type="hidden"
                  value={startContext.curriculumVersion}
                />
                <input
                  name="lessonId"
                  type="hidden"
                  value={startContext.lessonId}
                />
                <input
                  name="enrolmentId"
                  type="hidden"
                  value={startContext.enrolmentId}
                />
                {startContext.organizationAssignmentId ? (
                  <input
                    name="organizationAssignmentId"
                    type="hidden"
                    value={startContext.organizationAssignmentId}
                  />
                ) : null}
              </>
            ) : null}
            <Button type="submit">
              {attempt ? "Start a new attempt" : "Start activity"}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <InteractiveActivity
      activity={activity}
      attempt={attempt}
      feedback={feedback}
      returnTo={returnTo}
    />
  );
}

function InteractiveActivity({
  activity,
  attempt,
  feedback,
  returnTo,
}: Readonly<{
  activity: ActivityContent;
  attempt: ActivityAttemptView;
  feedback: ActivityFeedback | null;
  returnTo: string;
}>) {
  const [isPending, startTransition] = useTransition();
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [responseDirty, setResponseDirty] = useState(false);
  const [revision, setRevision] = useState(attempt.revision);

  function submitResponse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const response = responseFromForm(activity, formData);
    if (response === null) {
      setSaveMessage("Complete all required fields before saving.");
      return;
    }
    formData.set("attemptId", attempt.id);
    formData.set("expectedRevision", String(revision));
    formData.set("response", JSON.stringify(response));

    startTransition(async () => {
      const result = await saveLearningActivityResponseAction(formData);
      if (result.revision !== null) setRevision(result.revision);
      if (result.saved) setResponseDirty(false);
      setSaveMessage(
        result.saved
          ? "Response saved."
          : (result.message ?? "Could not save."),
      );
    });
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{activity.type.replaceAll("_", " ")}</Badge>
          <Badge variant="secondary">{activity.skills.join(", ")}</Badge>
        </div>
        <CardTitle>{activity.title}</CardTitle>
        {activity.description ? (
          <CardDescription>{activity.description}</CardDescription>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-5">
        <ActivityPrompt activity={activity} />
        {isResponseActivity(activity) ? (
          <form
            className="space-y-5"
            onChange={() => setResponseDirty(true)}
            onSubmit={submitResponse}
          >
            <fieldset className="space-y-5" disabled={isPending}>
              <ResponseFields activity={activity} response={attempt.response} />
            </fieldset>
            {saveMessage ? (
              <p aria-live="polite" className="text-sm text-muted-foreground">
                {saveMessage}
              </p>
            ) : null}
            <Button disabled={isPending} type="submit">
              {isPending ? "Saving…" : "Save response"}
            </Button>
          </form>
        ) : null}
        <form action={completeLearningActivityAction}>
          <input name="attemptId" type="hidden" value={attempt.id} />
          <input name="expectedRevision" type="hidden" value={revision} />
          <input name="returnTo" type="hidden" value={returnTo} />
          <Button
            disabled={
              isPending || (isResponseActivity(activity) && responseDirty)
            }
            type="submit"
            variant="outline"
          >
            Mark complete
          </Button>
        </form>
        {attempt.response ? (
          <Feedback activity={activity} feedback={feedback} />
        ) : null}
      </CardContent>
    </Card>
  );
}

function ActivityPrompt({ activity }: Readonly<{ activity: ActivityContent }>) {
  switch (activity.type) {
    case "reading":
      return (
        <div className="space-y-4">
          {activity.payload.blocks.map((block, blockPosition) => {
            const blockKey = `${block.type}:${JSON.stringify(block)}:${blockPosition}`;
            if (block.type === "heading") {
              return block.level === 2 ? (
                <h2
                  className="font-heading text-xl font-semibold"
                  key={blockKey}
                >
                  {block.text}
                </h2>
              ) : (
                <h3
                  className="font-heading text-lg font-semibold"
                  key={blockKey}
                >
                  {block.text}
                </h3>
              );
            }
            if (block.type === "paragraph") {
              return (
                <p className="leading-7 text-muted-foreground" key={blockKey}>
                  {block.text}
                </p>
              );
            }
            if (block.type === "quotation") {
              return (
                <blockquote
                  className="border-l-2 border-brand-teal pl-4 italic text-muted-foreground"
                  key={blockKey}
                >
                  {block.text}
                  {block.attribution ? (
                    <footer className="mt-2 text-sm not-italic">
                      {block.attribution}
                    </footer>
                  ) : null}
                </blockquote>
              );
            }
            const List = block.ordered ? "ol" : "ul";
            return (
              <List
                className="list-inside list-disc space-y-2 text-muted-foreground"
                key={blockKey}
              >
                {block.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </List>
            );
          })}
          {activity.payload.passage ? (
            <p className="whitespace-pre-wrap leading-7 text-muted-foreground">
              {activity.payload.passage}
            </p>
          ) : null}
        </div>
      );
    case "listening":
      return (
        <MediaUnavailable
          transcript={activity.payload.transcript}
          instructions={activity.payload.instructions}
          kind="audio"
        />
      );
    case "video":
      return (
        <MediaUnavailable
          transcript={activity.payload.transcript ?? activity.payload.captions}
          instructions={activity.payload.instructions}
          kind="video"
        />
      );
    case "single_choice":
    case "multiple_choice":
      return <p className="font-medium">{activity.payload.prompt}</p>;
    case "true_false":
      return <p className="font-medium">{activity.payload.statement}</p>;
    case "fill_in_the_blank":
      return (
        <p className="flex flex-wrap items-center gap-2 font-medium">
          {activity.payload.prompt.map((segment, segmentPosition) =>
            segment.type === "text" ? (
              <span key={`text:${segment.text}:${segmentPosition}`}>
                {segment.text}
              </span>
            ) : (
              <span
                aria-hidden="true"
                className="inline-block w-20 border-b-2 border-brand-teal"
                key={segment.id}
              />
            ),
          )}
        </p>
      );
    case "matching":
    case "ordering":
    case "short_answer":
    case "extended_response":
      return <p className="font-medium">{activity.payload.prompt}</p>;
    case "speaking_practice":
      return (
        <div className="space-y-3">
          <p className="font-medium">{activity.payload.prompt}</p>
          <p className="text-sm text-muted-foreground">
            {activity.payload.instructions}
          </p>
          <p className="rounded-lg border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
            Voice recording and automated speech feedback are not available.
          </p>
        </div>
      );
  }
}

function MediaUnavailable({
  kind,
  instructions,
  transcript,
}: Readonly<{
  kind: "audio" | "video";
  instructions: string;
  transcript?: string;
}>) {
  return (
    <div className="space-y-3">
      <p className="text-muted-foreground">{instructions}</p>
      <p className="rounded-lg border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
        {kind === "audio" ? "Audio" : "Video"} playback is unavailable pending
        provider and security approval.
      </p>
      {transcript ? (
        <details className="rounded-lg border border-border p-4">
          <summary className="cursor-pointer font-medium">
            Read transcript
          </summary>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
            {transcript}
          </p>
        </details>
      ) : null}
    </div>
  );
}

function ResponseFields({
  activity,
  response,
}: Readonly<{
  activity: ActivityContent;
  response: ActivityAttemptView["response"];
}>) {
  switch (activity.type) {
    case "single_choice":
    case "multiple_choice": {
      const inputType =
        activity.type === "single_choice" ? "radio" : "checkbox";
      return (
        <fieldset className="space-y-3">
          <legend className="sr-only">Choose your response</legend>
          {activity.payload.options.map((option) => (
            <label
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 hover:bg-muted/50"
              key={option.id}
            >
              <input
                className="mt-1 accent-brand-teal"
                defaultChecked={responseIncludesOption(response, option.id)}
                name="selectedOption"
                required={activity.type === "single_choice"}
                type={inputType}
                value={option.id}
              />
              <span>{option.text}</span>
            </label>
          ))}
        </fieldset>
      );
    }
    case "true_false":
      return (
        <fieldset className="flex gap-5">
          <legend className="sr-only">Choose true or false</legend>
          {[
            ["true", "True"],
            ["false", "False"],
          ].map(([value, label]) => (
            <label className="flex items-center gap-2" key={value}>
              <input
                className="accent-brand-teal"
                defaultChecked={
                  response?.type === "true_false" &&
                  response.answer === (value === "true")
                }
                name="answer"
                required
                type="radio"
                value={value}
              />
              {label}
            </label>
          ))}
        </fieldset>
      );
    case "fill_in_the_blank":
      return (
        <div className="space-y-3">
          {activity.payload.prompt
            .filter((segment) => segment.type === "blank")
            .map((blank) => (
              <label className="block space-y-1" key={blank.id}>
                <span className="text-sm text-muted-foreground">
                  Blank response
                </span>
                <input
                  autoComplete="off"
                  className="w-full rounded-lg border border-input bg-background px-3 py-2"
                  defaultValue={
                    response?.type === "fill_in_the_blank"
                      ? response.answers.find(
                          (answer) => answer.blankId === blank.id,
                        )?.response
                      : undefined
                  }
                  maxLength={50_000}
                  name={`blank:${blank.id}`}
                  required
                />
              </label>
            ))}
        </div>
      );
    case "matching":
      return (
        <div className="space-y-3">
          {activity.payload.leftItems.map((left) => (
            <label
              className="grid gap-2 sm:grid-cols-2 sm:items-center"
              key={left.id}
            >
              <span>{left.text}</span>
              <select
                className="w-full rounded-lg border border-input bg-background px-3 py-2"
                defaultValue={
                  response?.type === "matching"
                    ? response.pairs.find((pair) => pair.leftId === left.id)
                        ?.rightId
                    : ""
                }
                name={`match:${left.id}`}
                required
              >
                <option value="">Choose a match</option>
                {activity.payload.rightItems.map((right) => (
                  <option key={right.id} value={right.id}>
                    {right.text}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      );
    case "ordering":
      return (
        <div className="space-y-3">
          {activity.payload.items.map((item) => (
            <label
              className="grid gap-2 sm:grid-cols-[1fr_10rem] sm:items-center"
              key={item.id}
            >
              <span>{item.text}</span>
              <select
                aria-label={`Order for ${item.text}`}
                className="w-full rounded-lg border border-input bg-background px-3 py-2"
                defaultValue={
                  response?.type === "ordering"
                    ? String(response.orderedItemIds.indexOf(item.id) + 1)
                    : String(activity.payload.items.indexOf(item) + 1)
                }
                name={`order:${item.id}`}
                required
              >
                {activity.payload.items.map((_, position) => (
                  <option key={`position-${position + 1}`} value={position + 1}>
                    {position + 1}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      );
    case "short_answer":
    case "extended_response":
      return (
        <label className="block space-y-2">
          <span className="text-sm font-medium">Your response</span>
          <textarea
            className="min-h-32 w-full rounded-lg border border-input bg-background px-3 py-2"
            defaultValue={
              response?.type === activity.type ? response.text : undefined
            }
            maxLength={
              activity.payload.responseConstraints?.maxLength ?? 50_000
            }
            minLength={activity.payload.responseConstraints?.minLength}
            name="text"
            required
          />
          {activity.payload.responseConstraints?.instructions ? (
            <span className="block text-sm text-muted-foreground">
              {activity.payload.responseConstraints.instructions}
            </span>
          ) : null}
        </label>
      );
    case "reading":
    case "listening":
    case "video":
    case "speaking_practice":
      return null;
  }
}

function responseFromForm(
  activity: ActivityContent,
  formData: FormData,
): unknown | null {
  const schemaVersion = activity.schemaVersion;
  switch (activity.type) {
    case "single_choice": {
      const selectedOptionId = formData.get("selectedOption");
      if (typeof selectedOptionId !== "string" || !selectedOptionId) {
        return null;
      }
      return { schemaVersion, type: activity.type, selectedOptionId };
    }
    case "multiple_choice": {
      const selectedOptionIds = formData
        .getAll("selectedOption")
        .filter((value): value is string => typeof value === "string");
      if (selectedOptionIds.length === 0) return null;
      return {
        schemaVersion,
        type: activity.type,
        selectedOptionIds,
      };
    }
    case "true_false": {
      const answer = formData.get("answer");
      if (answer !== "true" && answer !== "false") {
        return null;
      }
      return { schemaVersion, type: activity.type, answer: answer === "true" };
    }
    case "fill_in_the_blank": {
      const answers = activity.payload.prompt
        .filter((segment) => segment.type === "blank")
        .map(({ id }) => ({
          blankId: id,
          response: String(formData.get(`blank:${id}`) ?? ""),
        }));
      if (answers.some(({ response }) => !response.trim())) return null;
      return {
        schemaVersion,
        type: activity.type,
        answers,
      };
    }
    case "matching": {
      const pairs = activity.payload.leftItems.map(({ id }) => ({
        leftId: id,
        rightId: String(formData.get(`match:${id}`) ?? ""),
      }));
      if (pairs.some(({ rightId }) => !rightId)) return null;
      return {
        schemaVersion,
        type: activity.type,
        pairs,
      };
    }
    case "ordering": {
      const items = activity.payload.items.map((item) => ({
        id: item.id,
        order: Number(formData.get(`order:${item.id}`)),
      }));
      if (
        items.some(
          ({ order }) =>
            !Number.isSafeInteger(order) || order < 1 || order > items.length,
        ) ||
        new Set(items.map(({ order }) => order)).size !== items.length
      ) {
        return null;
      }
      return {
        schemaVersion,
        type: activity.type,
        orderedItemIds: items
          .sort((first, second) => first.order - second.order)
          .map(({ id }) => id),
      };
    }
    case "short_answer":
    case "extended_response": {
      const text = String(formData.get("text") ?? "");
      if (!text.trim()) return null;
      return {
        schemaVersion,
        type: activity.type,
        text,
      };
    }
    case "reading":
    case "listening":
    case "video":
    case "speaking_practice":
      return null;
  }
}

function isResponseActivity(activity: ActivityContent): activity is Extract<
  ActivityContent,
  {
    type:
      | "single_choice"
      | "multiple_choice"
      | "true_false"
      | "fill_in_the_blank"
      | "matching"
      | "ordering"
      | "short_answer"
      | "extended_response";
  }
> {
  return !["reading", "listening", "video", "speaking_practice"].includes(
    activity.type,
  );
}

function Feedback({
  activity,
  feedback,
}: Readonly<{
  activity: ActivityContent;
  feedback: ActivityFeedback | null;
}>) {
  if (!feedback) {
    return (
      <p className="mt-3 text-sm text-muted-foreground">
        This activity does not provide automatic feedback.
      </p>
    );
  }
  return (
    <div className="mt-4 space-y-2" aria-live="polite">
      <ul className="flex flex-wrap gap-2">
        {feedback.parts.map((part, index) => (
          <li key={`${part.partId}:${index}`}>
            <Badge variant={part.correct ? "secondary" : "destructive"}>
              {feedbackPartLabel(activity, part.partId, index)}:{" "}
              {part.correct ? "Correct" : "Review"}
            </Badge>
          </li>
        ))}
      </ul>
      {feedback.explanation ? (
        <p className="text-sm text-muted-foreground">{feedback.explanation}</p>
      ) : null}
    </div>
  );
}

function feedbackPartLabel(
  activity: ActivityContent,
  partId: string,
  index: number,
): string {
  switch (activity.type) {
    case "multiple_choice":
      return (
        activity.payload.options.find((option) => option.id === partId)?.text ??
        `Option ${index + 1}`
      );
    case "fill_in_the_blank":
      return `Blank ${index + 1}`;
    case "matching":
      return (
        activity.payload.leftItems.find((item) => item.id === partId)?.text ??
        `Pair ${index + 1}`
      );
    case "ordering":
      return (
        activity.payload.items.find((item) => item.id === partId)?.text ??
        `Item ${index + 1}`
      );
    default:
      return "Response";
  }
}

function responseIncludesOption(
  _response: ActivityAttemptView["response"],
  _optionId: string,
): boolean {
  return (
    (_response?.type === "single_choice" &&
      _response.selectedOptionId === _optionId) ||
    (_response?.type === "multiple_choice" &&
      _response.selectedOptionIds.includes(_optionId))
  );
}
