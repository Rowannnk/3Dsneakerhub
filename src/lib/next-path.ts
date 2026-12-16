/** Where to go after signing in. Only pages of this site, never another address. */
export const safePath = (value: unknown) => (typeof value === "string" && /^\/[a-z][a-z0-9/-]*$/i.test(value) ? value : "/my");
