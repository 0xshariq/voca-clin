export class IdentityMappingConflictError extends Error {
  constructor() {
    super("The authentication identity is already mapped.");
    this.name = "IdentityMappingConflictError";
  }
}

export class IdentityInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IdentityInvariantError";
  }
}
