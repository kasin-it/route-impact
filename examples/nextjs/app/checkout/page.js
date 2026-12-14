import Counter from '../../components/Counter';
import Price from '../../components/Price';
import styles from './checkout.module.css';
export default function Checkout(){ return <main className={styles.c}><h1>Checkout now</h1><Price v={1999}/><Counter label="qty"/></main>; }
