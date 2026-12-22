import type { INestApplication } from '@nestjs/common';

const METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;

export interface Route {
  method: (typeof METHODS)[number];
  /** Parametreleriyle tam yol: `/api/v1/manage/:communitySlug/events/:id`. */
  path: string;
}

/** Uygulamada gerçekten kayıtlı olan bütün uçlar (Express yönlendiricisinden okunur). */
export function listRoutes(app: INestApplication): Route[] {
  const express = app.getHttpAdapter().getInstance() as {
    router: {
      stack: {
        route?: { path: string; methods: Record<string, boolean> };
      }[];
    };
  };
  return express.router.stack.flatMap(({ route }) =>
    route
      ? METHODS.filter((method) => route.methods[method]).map((method) => ({
          method,
          path: route.path,
        }))
      : [],
  );
}
