export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Handle shared orders API
    if (url.pathname === "/api/orders") {
      const day = url.searchParams.get("day");
      if (!day) {
        return Response.json({ error: "Missing day" }, { status: 400 });
      }
      const key = `orders-${day}`;

      // GET: Read orders for a specific day
      if (request.method === "GET") {
        const raw = await env.CAWD_BURGER.get(key);
        return new Response(raw || "[]", {
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          },
        });
      }

      // POST: Create a new order with auto-incrementing daily number
      if (request.method === "POST") {
        const payload = await request.json();
        const raw = await env.CAWD_BURGER.get(key);
        const list = raw ? JSON.parse(raw) : [];
        const num = list.reduce((m, o) => Math.max(m, o.no || 0), 0) + 1;
        const pad = (n, w) => String(n).padStart(w, "0");

        const order = {
          ...payload,
          id: `${day}-${pad(num, 4)}`,
          no: num,
          day,
          status: "preparing",
          createdAt: Date.now(),
        };

        list.push(order);
        await env.CAWD_BURGER.put(key, JSON.stringify(list));
        return Response.json(order);
      }

      // PATCH: Update order status (preparing -> ready -> done)
      if (request.method === "PATCH") {
        const { id, status } = await request.json();
        const raw = await env.CAWD_BURGER.get(key);
        const list = raw ? JSON.parse(raw) : [];
        for (const item of list) {
          if (item.id === id) item.status = status;
        }
        await env.CAWD_BURGER.put(key, JSON.stringify(list));
        return Response.json({ ok: true });
      }

      // DELETE: Remove an order
      if (request.method === "DELETE") {
        const id = url.searchParams.get("id");
        const raw = await env.CAWD_BURGER.get(key);
        const list = raw ? JSON.parse(raw) : [];
        const filtered = list.filter((item) => item.id !== id);
        await env.CAWD_BURGER.put(key, JSON.stringify(filtered));
        return Response.json({ ok: true });
      }
    }

    // Serve static files (index.html) for all other requests
    return env.ASSETS.fetch(request);
  },
};
