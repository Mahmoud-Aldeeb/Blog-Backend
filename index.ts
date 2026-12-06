import app from "./app";

// Local entry point. On Vercel the function in api/index.js imports the app
// instead, so no listener is started there.
const PORT = process.env.PORT || 8000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
