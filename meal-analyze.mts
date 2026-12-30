import type { Context } from '@netlify/functions';
import { netlifyHandler } from '../../server/api';

export default (req: Request, context: Context) => netlifyHandler('meal', req, context.ip);
