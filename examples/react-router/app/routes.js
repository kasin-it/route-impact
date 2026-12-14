import { index, route, layout } from '@react-router/dev/routes';
export default [ index('routes/home.jsx'), route('checkout','routes/checkout.jsx'), route('about','routes/about.jsx'),
  layout('routes/shop-layout.jsx', [ route('shop','routes/shop.jsx'), route('shop/cart','routes/cart.jsx') ]) ];
