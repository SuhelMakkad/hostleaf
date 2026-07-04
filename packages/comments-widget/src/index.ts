// IIFE entry — this is what dist/comments.iife.js runs when the site-server
// injects it into a hosted page. The playground uses mount.ts directly with
// the mock api instead.
import { createHttpApi } from './api/http';
import { mountComments } from './mount';

mountComments({ api: createHttpApi() });
