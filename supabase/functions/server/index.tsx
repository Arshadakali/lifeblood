import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import * as kv from "./kv_store.tsx";
const app = new Hono();

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check endpoint
app.get("/make-server-bbdff639/health", (c) => {
  return c.json({ status: "ok" });
});

// ===== DONOR ROUTES =====
// Get all donors
app.get("/make-server-bbdff639/donors", async (c) => {
  try {
    const donors = await kv.getByPrefix("donor:");
    return c.json({ donors });
  } catch (error) {
    console.log(`Error fetching donors: ${error}`);
    return c.json({ error: "Failed to fetch donors" }, 500);
  }
});

// Get donor by ID
app.get("/make-server-bbdff639/donors/:id", async (c) => {
  try {
    const id = c.req.param("id");
    const donor = await kv.get(`donor:${id}`);
    if (!donor) {
      return c.json({ error: "Donor not found" }, 404);
    }
    return c.json({ donor });
  } catch (error) {
    console.log(`Error fetching donor: ${error}`);
    return c.json({ error: "Failed to fetch donor" }, 500);
  }
});

// Create donor
app.post("/make-server-bbdff639/donors", async (c) => {
  try {
    const body = await c.req.json();
    const id = crypto.randomUUID();
    const donor = { id, ...body, createdAt: new Date().toISOString() };
    await kv.set(`donor:${id}`, donor);
    return c.json({ donor }, 201);
  } catch (error) {
    console.log(`Error creating donor: ${error}`);
    return c.json({ error: "Failed to create donor" }, 500);
  }
});

// Update donor
app.put("/make-server-bbdff639/donors/:id", async (c) => {
  try {
    const id = c.req.param("id");
    const body = await c.req.json();
    const existing = await kv.get(`donor:${id}`);
    if (!existing) {
      return c.json({ error: "Donor not found" }, 404);
    }
    const donor = { ...existing, ...body, updatedAt: new Date().toISOString() };
    await kv.set(`donor:${id}`, donor);
    return c.json({ donor });
  } catch (error) {
    console.log(`Error updating donor: ${error}`);
    return c.json({ error: "Failed to update donor" }, 500);
  }
});

// Delete donor
app.delete("/make-server-bbdff639/donors/:id", async (c) => {
  try {
    const id = c.req.param("id");
    await kv.del(`donor:${id}`);
    return c.json({ success: true });
  } catch (error) {
    console.log(`Error deleting donor: ${error}`);
    return c.json({ error: "Failed to delete donor" }, 500);
  }
});

// ===== HOSPITAL ROUTES =====
// Get all hospitals
app.get("/make-server-bbdff639/hospitals", async (c) => {
  try {
    const hospitals = await kv.getByPrefix("hospital:");
    return c.json({ hospitals });
  } catch (error) {
    console.log(`Error fetching hospitals: ${error}`);
    return c.json({ error: "Failed to fetch hospitals" }, 500);
  }
});

// Create hospital
app.post("/make-server-bbdff639/hospitals", async (c) => {
  try {
    const body = await c.req.json();
    const id = crypto.randomUUID();
    const hospital = { id, ...body, createdAt: new Date().toISOString() };
    await kv.set(`hospital:${id}`, hospital);
    return c.json({ hospital }, 201);
  } catch (error) {
    console.log(`Error creating hospital: ${error}`);
    return c.json({ error: "Failed to create hospital" }, 500);
  }
});

// ===== REQUEST ROUTES =====
// Get all requests
app.get("/make-server-bbdff639/requests", async (c) => {
  try {
    const requests = await kv.getByPrefix("request:");
    return c.json({ requests });
  } catch (error) {
    console.log(`Error fetching requests: ${error}`);
    return c.json({ error: "Failed to fetch requests" }, 500);
  }
});

// Create request
app.post("/make-server-bbdff639/requests", async (c) => {
  try {
    const body = await c.req.json();
    const id = crypto.randomUUID();
    const request = { id, ...body, status: body.status || "pending", createdAt: new Date().toISOString() };
    await kv.set(`request:${id}`, request);
    return c.json({ request }, 201);
  } catch (error) {
    console.log(`Error creating request: ${error}`);
    return c.json({ error: "Failed to create request" }, 500);
  }
});

// Update request status
app.put("/make-server-bbdff639/requests/:id", async (c) => {
  try {
    const id = c.req.param("id");
    const body = await c.req.json();
    const existing = await kv.get(`request:${id}`);
    if (!existing) {
      return c.json({ error: "Request not found" }, 404);
    }
    const request = { ...existing, ...body, updatedAt: new Date().toISOString() };
    await kv.set(`request:${id}`, request);
    return c.json({ request });
  } catch (error) {
    console.log(`Error updating request: ${error}`);
    return c.json({ error: "Failed to update request" }, 500);
  }
});

// ===== INVENTORY ROUTES =====
// Get all inventory
app.get("/make-server-bbdff639/inventory", async (c) => {
  try {
    const inventory = await kv.getByPrefix("inventory:");
    return c.json({ inventory });
  } catch (error) {
    console.log(`Error fetching inventory: ${error}`);
    return c.json({ error: "Failed to fetch inventory" }, 500);
  }
});

// Create/Update inventory
app.post("/make-server-bbdff639/inventory", async (c) => {
  try {
    const body = await c.req.json();
    const id = crypto.randomUUID();
    const item = { id, ...body, createdAt: new Date().toISOString() };
    await kv.set(`inventory:${id}`, item);
    return c.json({ item }, 201);
  } catch (error) {
    console.log(`Error creating inventory item: ${error}`);
    return c.json({ error: "Failed to create inventory item" }, 500);
  }
});

// Update inventory
app.put("/make-server-bbdff639/inventory/:id", async (c) => {
  try {
    const id = c.req.param("id");
    const body = await c.req.json();
    const existing = await kv.get(`inventory:${id}`);
    if (!existing) {
      return c.json({ error: "Inventory item not found" }, 404);
    }
    const item = { ...existing, ...body, updatedAt: new Date().toISOString() };
    await kv.set(`inventory:${id}`, item);
    return c.json({ item });
  } catch (error) {
    console.log(`Error updating inventory: ${error}`);
    return c.json({ error: "Failed to update inventory" }, 500);
  }
});

// ===== STAFF ROUTES =====
// Get all staff
app.get("/make-server-bbdff639/staff", async (c) => {
  try {
    const staff = await kv.getByPrefix("staff:");
    return c.json({ staff });
  } catch (error) {
    console.log(`Error fetching staff: ${error}`);
    return c.json({ error: "Failed to fetch staff" }, 500);
  }
});

// Create staff
app.post("/make-server-bbdff639/staff", async (c) => {
  try {
    const body = await c.req.json();
    const id = crypto.randomUUID();
    const staffMember = { id, ...body, createdAt: new Date().toISOString() };
    await kv.set(`staff:${id}`, staffMember);
    return c.json({ staff: staffMember }, 201);
  } catch (error) {
    console.log(`Error creating staff: ${error}`);
    return c.json({ error: "Failed to create staff" }, 500);
  }
});

// ===== DONATION ROUTES =====
// Get all donations
app.get("/make-server-bbdff639/donations", async (c) => {
  try {
    const donations = await kv.getByPrefix("donation:");
    return c.json({ donations });
  } catch (error) {
    console.log(`Error fetching donations: ${error}`);
    return c.json({ error: "Failed to fetch donations" }, 500);
  }
});

// Create donation
app.post("/make-server-bbdff639/donations", async (c) => {
  try {
    const body = await c.req.json();
    const id = crypto.randomUUID();
    const donation = { id, ...body, date: body.date || new Date().toISOString(), createdAt: new Date().toISOString() };
    await kv.set(`donation:${id}`, donation);
    return c.json({ donation }, 201);
  } catch (error) {
    console.log(`Error creating donation: ${error}`);
    return c.json({ error: "Failed to create donation" }, 500);
  }
});

// Get donation statistics
app.get("/make-server-bbdff639/stats", async (c) => {
  try {
    const [donors, donations, requests, inventory] = await Promise.all([
      kv.getByPrefix("donor:"),
      kv.getByPrefix("donation:"),
      kv.getByPrefix("request:"),
      kv.getByPrefix("inventory:")
    ]);

    const totalDonors = donors.length;
    const totalDonations = donations.reduce((sum, d) => sum + (d.units || 0), 0);
    const pendingRequests = requests.filter(r => r.status === "pending").length;
    const totalUnits = inventory.reduce((sum, i) => sum + (i.unitsAvailable || 0), 0);

    return c.json({
      totalDonors,
      totalDonations,
      pendingRequests,
      totalUnits
    });
  } catch (error) {
    console.log(`Error fetching statistics: ${error}`);
    return c.json({ error: "Failed to fetch statistics" }, 500);
  }
});

Deno.serve(app.fetch);