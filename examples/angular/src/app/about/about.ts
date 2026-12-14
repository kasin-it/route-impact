import { Component } from '@angular/core';
import { Price } from '../shared/price';
@Component({ selector: 'app-about', imports: [Price], template: `<h1 class="c">About</h1>`, styles: `.c{color:red}` })
export class About {}
