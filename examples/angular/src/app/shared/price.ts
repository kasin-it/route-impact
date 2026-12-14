import { Component, input } from '@angular/core';
@Component({ selector: 'app-price', template: `<span>{{ (v()/100).toFixed(3) }}</span>` })
export class Price { v = input(0); }
