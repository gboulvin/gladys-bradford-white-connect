# Bradford White Connect

Surveillez et pilotez vos chauffe-eau Bradford White (application Bradford White Connect, cloud) depuis Gladys.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Bradford White Connect** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **E-mail** et **Mot de passe** : le compte de l'application mobile Bradford White Connect (accès cloud, pas de connexion locale).
- **Intervalle de rafraîchissement** : fréquence de lecture du cloud, en secondes (60 à 3600, 300 par défaut).
- Enregistrez, puis utilisez **Tester le compte** pour vérifier la connexion. Des identifiants erronés affichent « Connexion refusée » dans l'état de connexion.

## Utilisation

Chaque chauffe-eau du compte apparaît dans l'onglet Découverte : ajoutez-le pour obtenir ses fonctions : **mode**, **température cible** (°F, dans les limites de l'appareil), **température du ballon** et **chauffe** (lecture seule). Les modes Gladys correspondent à ceux de l'appareil : Auto = Hybride, Éco = Pompe à chaleur, Boost = Forte demande (Hybride+, pas sur tous les modèles), Manuel = Électrique, Absent = Vacances. Arrêt et Programme ne sont pas gérés.

## Scènes et tableaux de bord

**Déclencheurs** : _Mode de chauffe modifié_ (filtre par chauffe-eau et nouveau mode) et _Défaut du chauffe-eau_ (erreur ou surchauffe, avec la température du ballon).

**Actions** : _Régler le mode de chauffe_, _Régler la température cible_ (°F) et _Rafraîchir les chauffe-eau_.

**Widget** _Chauffe-eau_ : température du ballon en direct, mode, connexion et alertes de chaque chauffe-eau, avec un bouton de rafraîchissement.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-bradford-white-connect/issues).
