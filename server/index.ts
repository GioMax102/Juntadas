import 'dotenv/config';
import { createServer } from 'node:http';
import handler from './app.js';

const port = Number(process.env.PORT || 3001);
const host = process.env.SERVER_HOST || '127.0.0.1';
createServer(handler).listen(port, host, () => console.log(`API disponible en http://${host}:${port}`));
