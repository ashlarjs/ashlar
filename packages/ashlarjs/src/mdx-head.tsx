import { Meta, Title } from "@solidjs/meta";

/**
 * Injected at the top of every `.mdx` page by `remarkAshlarHead`, carrying the
 * page's frontmatter `title` and `description` into the document head.
 */
export function MdxHead(props: { title?: string; description?: string }) {
  return (
    <>
      {props.title ? <Title>{props.title}</Title> : null}
      {props.description ? <Meta name="description" content={props.description} /> : null}
    </>
  );
}
