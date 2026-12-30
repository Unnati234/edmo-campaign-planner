import 'dotenv/config';
import { createApp } from './app.js';
import { createDb } from './db.js';

const port = process.env.PORT || 4000;
const db = await createDb();
createApp(db).listen(port, () => console.log(`API running on http://localhost:${port}`));
