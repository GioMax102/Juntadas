import 'dotenv/config';
import { createServer } from 'node:http';
import handler from './app.js';

const port = Number(process.env.PORT || 3001);
createServer(handler).listen(port, '127.0.0.1', () => console.log(`API disponible en http://127.0.0.1:${port}`));
