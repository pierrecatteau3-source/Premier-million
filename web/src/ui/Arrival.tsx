/** L'écran d'attente des îles. Il est posé dès le toucher, avant de charger quoi que ce soit, et reste le même jusqu'à l'arrivée. */
export function Arrival() {
  return (
    <div className="arrivee" role="status">
      <p className="jeu">Les îles arrivent</p>
      <i />
    </div>
  );
}
