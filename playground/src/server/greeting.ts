import "server-only";

/** The e2e run checks that this text never reaches the client build. */
const SECRET = "server-only-secret-7f3a";

export const greet = (name: string) => `Hello ${name}, ${SECRET.length} characters stay here`;
