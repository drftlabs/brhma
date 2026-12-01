// Lets Node read the lib/ files the way Next.js does (imports without ".js").
import { register } from 'node:module';
register('./hooks.mjs', import.meta.url);
