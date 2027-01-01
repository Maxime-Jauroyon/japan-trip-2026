# Tests retirés du modèle (propres au voyage Japon)

Ces tests vérifiaient des données précises du voyage Japon 2026. À récrire pour votre voyage, en s’inspirant du dépôt d’origine (`japan-trip-2026`).

- tickets.test.js : billets dans l’ordre du voyage
- trip.test.js : lieux, hôtels et arrêts d’une ville sont dans son emprise
- trip.test.js : hôtel du jour et points à cadrer
- trip.test.js : séjours multiples : plages de jours (Tokyo aller / retour)
- trip.test.js : dates des jours ↔ ISO
- trip.test.js : photo d’une activité d’après son titre
- trip.test.js : photos d’une activité : fichiers locaux avec crédit
- trip.test.js : un jour de voyage n’apparaît que dans les villes qu’il touche
- trip.test.js : dates de séjour pour l’étiquette de la carte
- trip.test.js : nuits par ville (somme des séjours)
- trip.test.js : jour ouvert par défaut dans le panneau ville
- trip.test.js : phrases utiles adaptées à chaque lieu
- trip.test.js : vols internationaux : arrivée le 1er jour, départ le dernier
- trip.test.js : alarme du lendemain : celle du jour suivant, rien le dernier jour
- trip.test.js : lien Itinéraire Google Maps : coordonnées par défaut, nom du lieu prioritaire
- data.test.js : les références { city } des trajets pointent vers l’objet ville
- data.test.js : index des journeys
- sounds.test.js : la famille de musique suit le type d’activité
- itinerary.test.js : journée classique : hôtel → activités dans l’ordre → hôtel
- itinerary.test.js : jour d’arrivée : départ de la gare ; jour de départ : fin à la gare
- itinerary.test.js : estimations : à pied si proche, transports sinon
- legs-bookings.test.js : segments carte et extrémités des trajets
- legs-bookings.test.js : faits : remettre à faire

`tests/template.test.js` couvre déjà les bases génériques (dates sur les 12 mois, premier et dernier jour, devise à centimes, soleil à l’ouest de Greenwich). Pour le reste (séjours, trajets, photos d’un lieu), écrire des tests sur vos propres données une fois le voyage rempli.
