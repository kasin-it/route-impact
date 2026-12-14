import { Links, Meta, Outlet, Scripts } from 'react-router';
import './app.css';
export default function Root(){ return <html><head><Meta/><Links/></head><body><nav>Nav</nav><Outlet/><Scripts/></body></html>; }
