export class IdentityMappingConflictError extends Error {
  constructor() {
    super("An authentication identity mapping already exists.");
    this.name = "IdentityMappingConflictError";
  }
}

export class IdentitySubjectDeletedError extends Error {
  constructor() {
    super("A deleted authentication subject cannot be provisioned.");
    this.name = "IdentitySubjectDeletedError";
  }
}

export class IdentityInvariantError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IdentityInvariantError";
  }
}
