import { internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { logAudit } from "./auditLog";

/**
 * Give an existing doctor account the admin role, or take it back. Internal:
 * only the Convex CLI or dashboard can run it.
 *
 *   npx convex run adminSetup:setRole '{"email": "you@example.com", "role": "admin"}'
 *
 * An admin keeps every doctor right (convex/authHelpers.ts), so the account's
 * own practice stays usable. A parent account is refused: the portal is open
 * to the parent role only, and the parent would lose it.
 */
export const setRole = internalMutation({
  args: {
    email: v.string(),
    role: v.union(v.literal("admin"), v.literal("doctor")),
  },
  handler: async (ctx, args) => {
    const email = args.email.trim().toLowerCase();
    const matches = await ctx.db
      .query("appUsers")
      .withIndex("by_email", (q) => q.eq("email", email))
      .take(2);
    if (matches.length === 0) throw new Error("No account has this email");
    if (matches.length > 1) throw new Error("More than one account has this email");

    const [account] = matches;
    const previousRole = account.role;
    if (previousRole === "patient") {
      throw new Error("This is a parent account: it cannot become a doctor or an admin");
    }

    const doctor = await ctx.db
      .query("doctors")
      .withIndex("by_authUserId", (q) => q.eq("authUserId", account.authUserId))
      .first();

    if (previousRole !== args.role) {
      await ctx.db.patch(account._id, { role: args.role });
      await logAudit(ctx, {
        actorAuthUserId: "cli",
        actorRole: "system",
        action: "admin.role_change",
        entityType: "appUsers",
        entityId: String(account._id),
        details: JSON.stringify({ from: previousRole, to: args.role }),
      });
    }
    return {
      email: account.email,
      previousRole,
      role: args.role,
      // false: /user stays empty for this account, only /admin works
      hasDoctorProfile: doctor !== null,
    };
  },
});
