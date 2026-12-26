
import { createClient } from "npm:@supabase/supabase-js@2.117.2";

export function cors(req: Request) {
  const allowed = (
    Deno.env.get("ALLOWED_ORIGINS") ||
    "https://mustaqim-air-services.web.app,https://mustaqim-air-services.firebaseapp.com,http://localhost:4173"
  )
    .split(",")
    .map((origin) => origin.trim());

  const origin = req.headers.get("Origin") || "";

  if (origin && !allowed.includes(origin)) {
    throw new Error("Origin not allowed");
  }

  return {
    "Access-Control-Allow-Origin": origin || allowed[0],
    "Access-Control-Allow-Headers":
      "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

export async function context(req: Request) {
  if (req.method !== "POST") {
    throw new Error("POST required");
  }

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  const bearer = req.headers.get("Authorization") || "";

  if (!bearer.startsWith("Bearer ")) {
    throw new Error("Authentication required");
  }

  const userClient = createClient(url, anon, {
    global: {
      headers: {
        Authorization: bearer,
      },
    },
    auth: {
      persistSession: false,
    },
  });

  const { data, error } = await userClient.auth.getUser(
    bearer.slice(7)
  );

  if (error || !data.user) {
    throw new Error("Authentication required");
  }

  const admin = createClient(url, secret, {
    auth: {
      persistSession: false,
    },
  });

  return {
    user: data.user,
    userClient,
    admin,
  };
}

export function serve(
  handler: (req: Request) => Promise<unknown>
) {
  Deno.serve(async (req) => {
    let headers: Record<string, string> = {};

    try {
      headers = cors(req);

      if (req.method === "OPTIONS") {
        return new Response(null, {
          status: 204,
          headers,
        });
      }

      const result = await handler(req);

      return Response.json(result, {
        headers,
      });
    } catch (error) {
      return Response.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Request failed",
        },
        {
          status: 400,
          headers,
        }
      );
    }
  });
}
