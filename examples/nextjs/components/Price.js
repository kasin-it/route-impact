'use client';
export default function Price({v}) { return <span>${(v/100).toFixed(4)}</span>; }
