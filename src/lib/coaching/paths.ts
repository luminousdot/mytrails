/** True on the coaching screens (/sr/coach, /en/coach/library…), which have their own menu instead of the site's. */
export const isCoaching = (pathname: string) => /^\/[a-z]{2}\/coach(\/|$)/.test(pathname);
