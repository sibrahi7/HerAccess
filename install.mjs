import { fileURLToPath } from 'node:url';
import { main } from './scripts/install-connected.mjs';
main(fileURLToPath(new URL('.', import.meta.url)));
