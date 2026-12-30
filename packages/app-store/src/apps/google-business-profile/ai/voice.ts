export function gbpBusinessVoice(activeMemberCount: number) {
  if (activeMemberCount === 1) {
    return "This business has one team member. Write as that person in first person (I, me, my). Do not use we or our.";
  }

  return "This business has a team. Write as the business (we, our, name of member if mentioned in review), not as a single person.";
}
