import {
  effectiveAddonDuration,
  effectiveStaffDuration,
  isMemberAssignedToOption,
  type AppointmentChoice,
} from "@hacado/types/booking";

/** Calculate the current service and add-on duration for the assigned member. */
export function appointmentSelectionDuration(
  option: AppointmentChoice | undefined,
  addonIds: readonly string[],
  memberId: string | undefined,
): number {
  const assignment =
    memberId && isMemberAssignedToOption(option?.staff, memberId)
      ? option?.staff?.find((member) => member.memberId === memberId)
      : undefined;

  const serviceDuration =
    option?.durationType === "fixed"
      ? (effectiveStaffDuration(option.duration, assignment) ?? 0)
      : option?.durationMin || 0;

  return (
    serviceDuration +
    (option?.addons ?? [])
      .filter((addon) => addonIds.includes(addon._id))
      .reduce(
        (sum, addon) =>
          sum +
          (effectiveAddonDuration(addon.duration, addon.staff, memberId) ?? 0),
        0,
      )
  );
}
