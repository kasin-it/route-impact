import { Routes } from '@angular/router';
export const routes: Routes = [
  { path: 'checkout', loadComponent: () => import('./checkout/checkout').then(m => m.Checkout) },
  { path: 'about', loadComponent: () => import('./about/about').then(m => m.About) },
  { path: 'shop', loadComponent: () => import('./shop/shop').then(m => m.Shop) },
  { path: 'shop/cart', loadComponent: () => import('./cart/cart').then(m => m.Cart) },
];
