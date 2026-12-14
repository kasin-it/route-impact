import { Component } from '@angular/core';
import { Price } from '../shared/price';
@Component({ selector: 'app-shop', imports: [Price], template: `<h1 class="c">Shop</h1><app-price [v]="1999"/>`, styles: `.c{color:red}` })
export class Shop {}
