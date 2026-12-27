export type AssignmentResourceOption = Readonly<{
  key: string;
  label: string;
}>;

/**
 * Builds the resource picker for an existing assignment so the select shows the
 * resource the assignment already pins. When that resource is no longer
 * assignable it stays visible as the selected option, ensuring a title-only
 * save never silently swaps the assignment onto another resource.
 */
export function assignmentResourcePicker(input: {
  options: readonly AssignmentResourceOption[];
  savedKey: string;
  savedLabel: string;
}): Readonly<{
  options: readonly AssignmentResourceOption[];
  selected: string;
}> {
  const savedIsListed = input.options.some(
    (option) => option.key === input.savedKey,
  );
  return {
    selected: input.savedKey,
    options: savedIsListed
      ? input.options
      : [
          {
            key: input.savedKey,
            label: `${input.savedLabel} (currently assigned)`,
          },
          ...input.options,
        ],
  };
}
