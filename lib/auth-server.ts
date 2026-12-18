import { convexBetterAuthNextJs } from "@convex-dev/better-auth/nextjs";
import { getToken as readOrFetchToken } from "@convex-dev/better-auth/utils";
import { getSessionCookie } from "better-auth/cookies";
import type { Preloaded } from "convex/react";
import {
  fetchAction,
  fetchMutation,
  fetchQuery,
  preloadQuery,
} from "convex/nextjs";
import type { FunctionReference, FunctionReturnType } from "convex/server";
import { headers as requestHeaders } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { isAuthError } from "./utils";

const convexSiteUrl = process.env.NEXT_PUBLIC_CONVEX_SITE_URL!;

const tokenOptions = {
  jwtCache: {
    enabled: true,
    isAuthError,
    // The library keeps using the JWT cookie until 60 s AFTER it expires, and
    // Convex rejects an expired token. A negative tolerance makes it a safety
    // margin instead: a token with less than 90 s left is fetched again.
    expirationToleranceSeconds: -90,
  },
};

// The route handler (/api/auth/*) still comes from the library. It serves the
// browser and is not part of the fault described below.
export const { handler } = convexBetterAuthNextJs({
  convexUrl: process.env.NEXT_PUBLIC_CONVEX_URL!,
  convexSiteUrl,
  ...tokenOptions,
});

type OptionalArgs<FuncRef extends FunctionReference<any, any>> =
  keyof FuncRef["_args"] extends never
    ? [args?: Record<string, never>]
    : [args: FuncRef["_args"]];

type TokenResult = { isFresh: boolean; token: string | undefined };

/**
 * Sign-in token for the current request.
 *
 * Library 0.10.9 forwards the browser's request headers unchanged when it asks
 * the Convex site for a new token. When the 15-minute JWT cookie had lapsed
 * (a long note, a sleeping tab) that fetch came back empty, and the page or
 * the save ran as "signed out" although the session was valid. This is the
 * fix of library 0.13.0 (hop-by-hop headers removed, plain response asked
 * for), plus one more try when a signed-in request still gets no token.
 */
const cachedGetToken = cache(
  async (forceRefresh: boolean = false): Promise<TokenResult> => {
    // The library reads the clock before it reads the cookie. Under Cache
    // Components that is "unstable value new Date() while prerendering".
    // connection() first marks the work as request-time.
    await connection();
    const incoming = await requestHeaders();
    const forwarded = new Headers(incoming);
    forwarded.delete("content-length");
    forwarded.delete("transfer-encoding");
    forwarded.delete("connection");
    forwarded.delete("host");
    forwarded.set("accept-encoding", "identity");

    const first = await readOrFetchToken(convexSiteUrl, forwarded, {
      ...tokenOptions,
      forceRefresh,
    });
    if (first.token || !getSessionCookie(forwarded)) {
      return first;
    }
    // A session cookie is present but no token came back: try one more time
    // before the request is treated as signed out.
    console.warn("[auth-server] no token for a request with a session cookie, retrying once");
    const second = await readOrFetchToken(convexSiteUrl, forwarded, {
      ...tokenOptions,
      forceRefresh: true,
    });
    if (!second.token) {
      console.warn("[auth-server] still no token after the retry");
    }
    return second;
  },
);

async function callWithToken<T>(
  fn: (token: string | undefined) => Promise<T>,
): Promise<T> {
  const current = await cachedGetToken(false);
  try {
    return await fn(current.token);
  } catch (error) {
    // A token that was just fetched cannot be the cause: give the error back.
    if (current.isFresh) {
      throw error;
    }
    // The token came from the cookie and may have been refused: fetch a new
    // one and run the call one more time.
    const renewed = await cachedGetToken(true);
    return await fn(renewed.token);
  }
}

export const getToken = async (): Promise<string | undefined> => {
  return (await cachedGetToken(false)).token;
};

export const isAuthenticated = async (): Promise<boolean> => {
  return !!(await cachedGetToken(false)).token;
};

export const preloadAuthQuery = async <Query extends FunctionReference<"query">>(
  query: Query,
  ...args: OptionalArgs<Query>
): Promise<Preloaded<Query>> => {
  return callWithToken((token) =>
    preloadQuery(query, ...([args[0], { token }] as any)),
  ) as Promise<Preloaded<Query>>;
};

export const fetchAuthQuery = async <Query extends FunctionReference<"query">>(
  query: Query,
  ...args: OptionalArgs<Query>
): Promise<FunctionReturnType<Query>> => {
  return callWithToken((token) =>
    fetchQuery(query, ...([args[0], { token }] as any)),
  );
};

export const fetchAuthMutation = async <
  Mutation extends FunctionReference<"mutation">,
>(
  mutation: Mutation,
  ...args: OptionalArgs<Mutation>
): Promise<FunctionReturnType<Mutation>> => {
  return callWithToken((token) =>
    fetchMutation(mutation, ...([args[0], { token }] as any)),
  );
};

export const fetchAuthAction = async <Action extends FunctionReference<"action">>(
  action: Action,
  ...args: OptionalArgs<Action>
): Promise<FunctionReturnType<Action>> => {
  return callWithToken((token) =>
    fetchAction(action, ...([args[0], { token }] as any)),
  );
};
