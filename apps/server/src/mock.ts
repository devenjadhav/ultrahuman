import { homedir } from 'node:os';
import { join } from 'node:path';
process.env.GOOGLE_API_ORIGIN_OVERRIDE ??= 'http://127.0.0.1:7788';
process.env.GOOGLE_CLIENT_ID = 'mock';
process.env.GOOGLE_CLIENT_SECRET = 'mock';
process.env.ULTRAHUMAN_DATA_DIR ??= join(homedir(), '.ultrahuman-demo');
await import('./index.js');
