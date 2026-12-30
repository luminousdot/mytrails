import type { SVGProps } from "react";

/** Google's "G", in its own colours (Google's sign-in branding asks for it unchanged). */
function GoogleIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 48 48" width="1em" height="1em" aria-hidden {...props}>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** Instagram logo glyph (official shape, monochrome). */
function InstagramIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden {...props}>
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 1.366.062 2.633.334 3.608 1.308.975.975 1.246 2.242 1.308 3.608.058 1.266.07 1.646.07 4.85s-.012 3.584-.07 4.85c-.062 1.366-.334 2.633-1.308 3.608-.975.975-2.242 1.246-3.608 1.308-1.266.058-1.646.07-4.85.07s-3.584-.012-4.85-.07c-1.366-.062-2.633-.334-3.608-1.308-.975-.975-1.246-2.242-1.308-3.608C2.175 15.584 2.163 15.204 2.163 12s.012-3.584.07-4.85c.062-1.366.334-2.633 1.308-3.608.975-.975 2.242-1.246 3.608-1.308 1.266-.058 1.646-.07 4.85-.07zm0-2.163c-3.259 0-3.667.014-4.947.072-1.615.073-3.1.448-4.253 1.601C1.647 2.826 1.272 4.311 1.199 5.926 1.141 7.206 1.127 7.614 1.127 12c0 4.386.014 4.794.072 6.074.073 1.615.448 3.1 1.601 4.253 1.153 1.153 2.638 1.528 4.253 1.601C8.333 23.986 8.741 24 12 24s3.667-.014 4.947-.072c1.615-.073 3.1-.448 4.253-1.601 1.153-1.153 1.528-2.638 1.601-4.253.058-1.28.072-1.688.072-6.074 0-4.386-.014-4.794-.072-6.074-.073-1.615-.448-3.1-1.601-4.253C20.047 1.52 18.562 1.145 16.947 1.072 15.667 1.014 15.259 1 12 1zm0 5.838a5.162 5.162 0 1 0 0 10.324 5.162 5.162 0 0 0 0-10.324zm0 8.162a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm5.338-9.87a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z" />
    </svg>
  );
}

/** A sports watch, drawn like Once UI's line icons. */
function WatchIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
      <circle cx="12" cy="12" r="6" />
      <path d="M12 9.5V12l1.5 1.5M8.5 7l.8-3.6A1 1 0 0 1 10.300 2.600h3.400a1 1 0 0 1 1 .8L15.500 7M8.500 17l.8 3.600a1 1 0 0 0 1 .8h3.400a1 1 0 0 0 1-.8l.8-3.600" />
    </svg>
  );
}

/** Icons Once UI doesn't ship, added to its set in Providers. */
export const customIcons = { google: GoogleIcon, instagram: InstagramIcon, watch: WatchIcon };

declare module "@once-ui-system/core" {
  interface IconLibraryOverrides {
    google: typeof GoogleIcon;
    instagram: typeof InstagramIcon;
    watch: typeof WatchIcon;
  }
}
