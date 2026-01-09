import api from "./api";

// Import bot (this starts the bot)
import "./bot";

// Start API server (Railway uses PORT, fallback to API_PORT or 3002)
const PORT = process.env.PORT || process.env.API_PORT || 3002;

console.log(`🌐 API server ishga tushdi: http://localhost:${PORT}`);

export default {
  port: PORT,
  fetch: api.fetch,
};
