export const isUnder = (pathname: string, href: string): boolean =>
  pathname === href || pathname.startsWith(`${href}/`);
