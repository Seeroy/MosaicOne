/** no config that could redirect the build, nothing outside the shape of a module */
const ALLOWED = [
  /^mosaic-module\.json$/,
  /^faq\.json$/,
  /^SKILL\.md$/,
  /^src\/(backend|frontend)\/([\w-]+\/)*[\w-]+(\.[\w-]+)?\.tsx?$/,
  /^migrations\/\d{4}_[a-z0-9_]+\.sql$/,
  /^locales\/(ru|en)\.json$/,
];

export const MAX_FILE_CHARS = 60_000;
export const MAX_FILES = 60;

export const isDraftFile = (path: string): boolean => ALLOWED.some((rule) => rule.test(path));

/** Short name of a draft: the module is `studio.<name>` and its slug `my-<name>` */
export const NAME = /^[a-z][a-z0-9-]{1,24}$/;

export const slugOf = (name: string): string => `my-${name}`;
export const moduleIdOf = (name: string): string => `studio.${name}`;
