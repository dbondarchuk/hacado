import { redirect } from "next/navigation";

/**
 * @openapi
 * tags:
 *   - Authentication
 * summary: Redirect after email verification
 * responses:
 *   "307":
 *     description: Redirect to /?verified=true.
 *     headers:
 *       Location:
 *         schema:
 *           type: string
 */
export const GET = async () => {
  return redirect("/?verified=true");
};
