import { createPolar, type Polar } from "@polar-sh/sdk/2026-10";
import { PolarConfig } from "./types";

let polarSingleton: Polar | null = null;

export function getPolarClient({ accessToken, server }: PolarConfig): Polar {
  if (!polarSingleton) {
    polarSingleton = createPolar({ accessToken, environment: server });
  }

  return polarSingleton;
}
