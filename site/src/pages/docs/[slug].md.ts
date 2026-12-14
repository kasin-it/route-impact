import type { APIRoute, GetStaticPaths } from 'astro';
import { docMarkdown, getDocs, markdownResponse, type Doc } from '../../lib/docs';

// /docs/<name>.md: every documentation page as Markdown.
export const getStaticPaths: GetStaticPaths = async () =>
  (await getDocs()).filter((d) => d.id !== 'index').map((doc) => ({ params: { slug: doc.id }, props: { doc } }));

export const GET: APIRoute = ({ props, site }) => markdownResponse(docMarkdown(props.doc as Doc, site));
