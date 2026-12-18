import { createFileRoute } from "@tanstack/react-router";
import { notificationWindow, publicNotification } from "@/lib/public-notifications";

export const Route = createFileRoute("/api/public/notifications/poll")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const window = notificationWindow(url.searchParams);
        const headers = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" };
        if (!window) return Response.json({ error: "Invalid user_id or after" }, { status: 400, headers });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const query = supabaseAdmin
          .from("notifications")
          .select("id,data,created_at")
          .eq("user_id", window.userId)
          .eq("type", "sale")
          .order("created_at", { ascending: false })
          .gt("created_at", window.after)
          .limit(5);

        const { data, error } = await query;
        if (error) return Response.json({ error: "Notification lookup failed" }, { status: 500, headers });

        return new Response(JSON.stringify((data ?? []).map(publicNotification)), {
          headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
