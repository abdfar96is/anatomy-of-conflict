// What the first selection brings: the file panel's code and, with it, the tour card's (its markup, strings and the
// tours' written sentences). A tour's first stop is a selection, so the card is in by the time a tour needs it; kept
// in one piece of code because a second one costs the first load more than the card weighs.

import * as card from '../tours/TourCard';
import { tourCard } from '../tours/tours';

tourCard(card);

export { Dossier } from '../dossier';
