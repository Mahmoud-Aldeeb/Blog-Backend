import app from "./app";
import { port } from "./config/env";

// Local entry point. On Vercel the function in api/index.js imports the app
// instead, so no listener is started there.
const PORT = port();
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
