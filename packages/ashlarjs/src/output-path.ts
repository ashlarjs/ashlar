/**
 * The path, relative to `dist/client`, that holds the file for a URL path. URLs are percent-encoded
 * (`/blog/%E4%BD%A0`), and servers decode them before they look for a file, so the file is named
 * `blog/你`. An encoded slash stays encoded: decoding it would name another folder.
 */
export function outputPath(pathname: string): string {
  return pathname
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment).replace(/[/\\\0]/g, encodeURIComponent);
      } catch {
        return segment;
      }
    })
    .join("/");
}
