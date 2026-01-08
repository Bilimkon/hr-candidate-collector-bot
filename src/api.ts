import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  getAllCandidates,
  getCandidateById,
  updateCandidateStatus,
  deleteCandidate,
  type Candidate,
} from "./database";

const app = new Hono();

// Enable CORS
app.use("/*", cors());

// Admin password
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";

// Simple auth middleware
const authMiddleware = async (c: any, next: any) => {
  const authHeader = c.req.header("Authorization");
  if (!authHeader || authHeader !== `Bearer ${ADMIN_PASSWORD}`) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  await next();
};

// Login endpoint
app.post("/api/login", async (c) => {
  const body = await c.req.json();
  if (body.password === ADMIN_PASSWORD) {
    return c.json({ success: true, token: ADMIN_PASSWORD });
  }
  return c.json({ error: "Invalid password" }, 401);
});

// Get all candidates
app.get("/api/candidates", authMiddleware, (c) => {
  const candidates = getAllCandidates();
  return c.json(candidates);
});

// Get candidate by ID
app.get("/api/candidates/:id", authMiddleware, (c) => {
  const id = parseInt(c.req.param("id"));
  const candidate = getCandidateById(id);
  if (!candidate) {
    return c.json({ error: "Candidate not found" }, 404);
  }
  return c.json(candidate);
});

// Update candidate status
app.patch("/api/candidates/:id/status", authMiddleware, async (c) => {
  const id = parseInt(c.req.param("id"));
  const body = await c.req.json();
  const { status } = body;

  if (!["pending", "approved", "rejected"].includes(status)) {
    return c.json({ error: "Invalid status" }, 400);
  }

  const candidate = getCandidateById(id);
  if (!candidate) {
    return c.json({ error: "Candidate not found" }, 404);
  }

  updateCandidateStatus(id, status);
  return c.json({ success: true });
});

// Delete candidate
app.delete("/api/candidates/:id", authMiddleware, (c) => {
  const id = parseInt(c.req.param("id"));
  const candidate = getCandidateById(id);
  if (!candidate) {
    return c.json({ error: "Candidate not found" }, 404);
  }

  deleteCandidate(id);
  return c.json({ success: true });
});

// Stats endpoint
app.get("/api/stats", authMiddleware, (c) => {
  const candidates = getAllCandidates();
  const stats = {
    total: candidates.length,
    pending: candidates.filter((c) => c.status === "pending").length,
    approved: candidates.filter((c) => c.status === "approved").length,
    rejected: candidates.filter((c) => c.status === "rejected").length,
  };
  return c.json(stats);
});

export default app;
