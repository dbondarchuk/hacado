import type { InstallServiceDraftItem } from "./types";

export type InstallServiceIssue =
  | "name"
  | "description"
  | "duration"
  | "duplicate";

export function getInstallServiceIssues(
  services: InstallServiceDraftItem[],
): Map<string, InstallServiceIssue[]> {
  const nameCounts = new Map<string, number>();
  for (const service of services) {
    const name = service.name.trim().slice(0, 256).toLowerCase();
    if (name.length >= 2) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  }

  const result = new Map<string, InstallServiceIssue[]>();
  for (const service of services) {
    const issues: InstallServiceIssue[] = [];
    const name = service.name.trim().slice(0, 256);
    if (name.length < 2) issues.push("name");
    else if ((nameCounts.get(name.toLowerCase()) ?? 0) > 1) {
      issues.push("duplicate");
    }

    const description = service.description.trim().slice(0, 1024);
    if (description.length > 0 && description.length < 2) {
      issues.push("description");
    }

    if (!Number.isFinite(service.duration) || service.duration < 1) {
      issues.push("duration");
    }

    if (issues.length) result.set(service.clientId, issues);
  }

  return result;
}
