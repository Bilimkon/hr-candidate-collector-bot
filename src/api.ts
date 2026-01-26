import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  getAllCandidates,
  getCandidateById,
  updateCandidateStatus,
  deleteCandidate,
} from "./database";

const app = new Hono();

// Enable CORS
app.use("/*", cors());

// Admin password and bot token
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
const BOT_TOKEN = process.env.BOT_TOKEN || "";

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

// Media proxy endpoint - streams Telegram files to admin panel
// Supports auth via header OR query param (for audio/video elements)
app.get("/api/media/:fileId", async (c) => {
  const fileId = c.req.param("fileId");
  const tokenFromQuery = c.req.query("token");
  const authHeader = c.req.header("Authorization");

  // Check auth from header or query param
  const isAuthorized =
    authHeader === `Bearer ${ADMIN_PASSWORD}` ||
    tokenFromQuery === ADMIN_PASSWORD;

  if (!isAuthorized) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  if (!BOT_TOKEN) {
    return c.json({ error: "Bot token not configured" }, 500);
  }

  try {
    // Get file path from Telegram
    const fileInfoRes = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/getFile?file_id=${fileId}`
    );
    const fileInfo = await fileInfoRes.json() as { ok: boolean; result?: { file_path: string } };

    if (!fileInfo.ok || !fileInfo.result?.file_path) {
      return c.json({ error: "File not found" }, 404);
    }

    // Fetch the actual file from Telegram
    const fileUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${fileInfo.result.file_path}`;
    const fileRes = await fetch(fileUrl);

    if (!fileRes.ok) {
      return c.json({ error: "Failed to fetch file" }, 500);
    }

    // Determine content type based on file extension
    const filePath = fileInfo.result.file_path;
    let contentType = "application/octet-stream";
    if (filePath.endsWith(".oga") || filePath.endsWith(".ogg")) {
      contentType = "audio/ogg";
    } else if (filePath.endsWith(".mp3")) {
      contentType = "audio/mpeg";
    } else if (filePath.endsWith(".mp4")) {
      contentType = "video/mp4";
    } else if (filePath.endsWith(".webm")) {
      contentType = "video/webm";
    }

    // Stream the file back to the client
    return new Response(fileRes.body, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (error) {
    console.error("Error fetching media:", error);
    return c.json({ error: "Failed to fetch media" }, 500);
  }
});

export default app;
