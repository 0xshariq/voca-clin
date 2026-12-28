import type { AiTaskPolicy } from "../domain/task-policy/ai-task-policy";

export interface AiProvider<Input, Output> {
  process(policy: AiTaskPolicy, input: Input): Promise<Output>;
}
