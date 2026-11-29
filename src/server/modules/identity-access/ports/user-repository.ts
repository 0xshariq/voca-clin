import type { InternalUser } from "../domain/user/user";
import type { UserStatus } from "../domain/user/user-status";

export interface UserRepository {
  findById(userId: string): Promise<InternalUser | null>;
  create(user: InternalUser): Promise<void>;
  updateStatus(
    userId: string,
    status: UserStatus,
    updatedAt: Date,
  ): Promise<InternalUser>;
}
