import { Component } from '@angular/core';
import { Price } from '../shared/price';
@Component({ selector: 'app-cart', imports: [Price], template: `<h1 class="c">Cart</h1>`, styles: `.c{color:red}` })
export class Cart {}
