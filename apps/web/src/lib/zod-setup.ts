import { z } from 'zod';

// Zod would otherwise build faster checks with eval, which the content security policy forbids.
z.config({ jitless: true });
