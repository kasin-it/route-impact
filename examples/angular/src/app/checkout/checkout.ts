import { Component } from '@angular/core';
import { Price } from '../shared/price';
@Component({ selector: 'app-checkout', imports: [Price], template: `<h1 class="c">Checkout now</h1><app-price [v]="1999"/>`, styles: `.c{color:red}` })
export class Checkout {}
