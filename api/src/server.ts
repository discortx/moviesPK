// Starts the API on your own computer. Vercel does not use this file; it uses app.ts.
import app from "./app.js";

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
