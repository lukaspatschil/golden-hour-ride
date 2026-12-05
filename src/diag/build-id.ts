/** Which build this is: the git hash plus build time, set by vite.config.ts; 'dev' where nothing set it (unit tests). */
export const buildId = (raw: string | undefined = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : undefined): string => raw || 'dev';
