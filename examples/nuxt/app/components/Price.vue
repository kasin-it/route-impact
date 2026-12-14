<script setup>const p = defineProps(['v'])</script><template><span>${{ (p.v/100).toFixed(3) }}</span></template>
