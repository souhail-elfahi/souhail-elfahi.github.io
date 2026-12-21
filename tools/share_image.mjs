// Prints the grid used by the share image: one line of bits per dataset.
import { rng, draw, keep } from "../assets/js/lasso.js";
const random = rng(2026);
console.log(JSON.stringify(Array.from({ length: 88 }, () => keep(draw(random)))));
