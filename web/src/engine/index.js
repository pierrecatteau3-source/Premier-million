/* Le moteur 3D des îles, repris de la maquette validée (v10.2). L'ordre compte : mondes, volcan et parure complètent Ile. */
import './mondes.js';
import './volcan.js';
import './parure.js';
import './touches.js';

export { Ile } from './ile.js';
export { calme, PILIERS, ILES, ANALYSE, VOLCAN, AMARRES, ICONES } from './scene.js';
export { DESSINS, METAUX, SECRETS, FAMILLES, SUCCES, PAR_ID, PAR_FAMILLE } from './succes.js';
export { LIEUX, CORPS, RAYONS, OBJETS, PAR_LIEU } from './objets.js';
