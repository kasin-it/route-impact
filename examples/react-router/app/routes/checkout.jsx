import Counter from '../components/Counter'; import Price from '../components/Price';
export async function loader(){ return { total: 1999 }; }
export default function Checkout({loaderData}){ return <main><h1>Checkout now</h1><Price v={loaderData.total}/><Counter/></main>; }
