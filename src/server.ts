import api from "./api";

// Import bot (this starts the bot)
import "./bot";

// Start API server
const PORT = process.env.API_PORT || 3002;

console.log(`🌐 API server ishga tushdi: http://localhost:${PORT}`);

export default {
  port: PORT,
  fetch: api.fetch,
};
