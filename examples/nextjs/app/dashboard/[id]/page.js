export const dynamic = 'force-dynamic';
export default async function D({params}){ const {id}=await params; return <main>Dash {id}</main>; }
